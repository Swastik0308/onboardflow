import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { Store } from '../src/store.js';

const today = () => new Date().toISOString().slice(0, 10);

async function withServer(run, options = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'onboardflow-'));
  const store = new Store(path.join(directory, 'data.json'));
  const app = createApp({ store, ...options });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run({ base, store, directory });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
}

async function request(base, route, options = {}) {
  const response = await fetch(`${base}${route}`, options);
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

function workflowInput(overrides = {}) {
  return {
    businessName: 'Northstar Studio',
    clientName: 'Acme & Co.',
    clientEmail: 'hello@acme.example',
    clientCompany: 'Acme & Co.',
    service: 'Brand refresh',
    startDate: today(),
    welcomeMessage: 'Welcome to your onboarding hub.',
    published: false,
    tasks: [
      { title: 'Kickoff call', description: 'Choose a time.', dueDate: today() },
      { title: 'Share assets', description: 'Upload files.', dueDate: today() },
    ],
    ...overrides,
  };
}

async function mcpRequest(base, payload, headers = {}) {
  const response = await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...headers,
    },
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  return { response, body };
}

test('REST workflow, editing, publishing, portal completion, and reminders', async () => {
  await withServer(async ({ base, store, directory }) => {
    const health = await request(base, '/api/health');
    assert.equal(health.response.status, 200);
    assert.equal(health.body.aiInside, false);

    const created = await request(base, '/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(workflowInput()),
    });
    assert.equal(created.response.status, 201);
    const workflow = created.body;
    assert.equal(workflow.published, false);
    assert.equal(workflow.tasks.length, 2);

    const draftPortal = await request(base, `/api/portal/${workflow.portalToken}`);
    assert.equal(draftPortal.response.status, 404);

    const updated = await request(base, `/api/workflows/${workflow.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...workflowInput(),
        clientName: 'Acme Updated',
        published: true,
        tasks: workflow.tasks.map((task, index) => ({
          ...task,
          title: index === 0 ? 'Kickoff call edited' : task.title,
        })),
      }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.clientName, 'Acme Updated');
    assert.equal(updated.body.published, true);
    assert.equal(updated.body.tasks[0].id, workflow.tasks[0].id);
    assert.equal(updated.body.tasks[0].title, 'Kickoff call edited');

    const completed = await request(base, `/api/portal/${workflow.portalToken}/tasks/${workflow.tasks[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(completed.response.status, 200);
    assert.equal(completed.body.progress, 50);
    assert.equal(completed.body.tasks[0].completed, true);

    const reminders = await request(base, '/api/reminders');
    assert.equal(reminders.response.status, 200);
    assert.equal(reminders.body.length, 1);
    assert.equal(reminders.body[0].state, 'due_today');
    assert.equal(reminders.body[0].taskTitle, 'Share assets');

    const portalPage = await fetch(`${base}${workflow.portalPath}`);
    assert.equal(portalPage.status, 200);
    assert.match(await portalPage.text(), /Client onboarding/);

    const persisted = new Store(path.join(directory, 'data.json'));
    const snapshot = await persisted.snapshot();
    assert.equal(snapshot.workflows.length, 1);
    assert.equal(snapshot.workflows[0].tasks[0].completed, true);
  });
});

test('MCP initialize, tool listing, creation, listing, and publishing', async () => {
  await withServer(async ({ base }) => {
    const initialized = await mcpRequest(base, {
      jsonrpc: '2.0', id: 1, method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } },
    });
    assert.equal(initialized.response.status, 200);
    assert.equal(initialized.body.result.serverInfo.name, 'onboardflow');

    const tools = await mcpRequest(base, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    assert.equal(tools.response.status, 200);
    assert.deepEqual(
      tools.body.result.tools.map((tool) => tool.name).sort(),
      ['create_onboarding_workflow', 'get_onboarding_workflow', 'list_onboarding_workflows', 'publish_onboarding_workflow'],
    );

    const created = await mcpRequest(base, {
      jsonrpc: '2.0', id: 3, method: 'tools/call',
      params: { name: 'create_onboarding_workflow', arguments: workflowInput({ published: true }) },
    });
    assert.equal(created.response.status, 200);
    const createdWorkflow = JSON.parse(created.body.result.content[0].text);
    assert.equal(createdWorkflow.clientName, 'Acme & Co.');
    assert.equal(createdWorkflow.published, true);

    const listed = await mcpRequest(base, {
      jsonrpc: '2.0', id: 4, method: 'tools/call',
      params: { name: 'list_onboarding_workflows', arguments: {} },
    });
    const listedWorkflows = JSON.parse(listed.body.result.content[0].text);
    assert.equal(listedWorkflows.length, 1);

    const published = await mcpRequest(base, {
      jsonrpc: '2.0', id: 5, method: 'tools/call',
      params: { name: 'publish_onboarding_workflow', arguments: { workflowId: createdWorkflow.id } },
    });
    assert.equal(published.response.status, 200);
    assert.equal(JSON.parse(published.body.result.content[0].text).published, true);
  });
});

test('MCP bearer token is enforced when configured', async () => {
  await withServer(async ({ base }) => {
    const unauthorized = await mcpRequest(base, {
      jsonrpc: '2.0', id: 1, method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } },
    });
    assert.equal(unauthorized.response.status, 401);

    const authorized = await mcpRequest(base, {
      jsonrpc: '2.0', id: 1, method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } },
    }, { Authorization: 'Bearer test-secret' });
    assert.equal(authorized.response.status, 200);
  }, { mcpAuthToken: 'test-secret' });
});

test('invalid input is rejected and dependencies contain no AI provider SDK', async () => {
  await withServer(async ({ base }) => {
    const invalid = await request(base, '/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(workflowInput({ startDate: '2026-02-30' })),
    });
    assert.equal(invalid.response.status, 400);
  });

  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const dependencyNames = Object.keys(packageJson.dependencies);
  assert.equal(dependencyNames.some((name) => /openai|anthropic|ai-sdk/i.test(name)), false);
});
