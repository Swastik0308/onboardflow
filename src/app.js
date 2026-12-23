import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerMcpRoutes } from './mcp.js';
import {
  createWorkflow,
  getPortalWorkflow,
  getWorkflow,
  listReminders,
  listWorkflows,
  present,
  publishWorkflow,
  setTaskCompletion,
  updateWorkflow,
} from './workflows.js';

const publicDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public',
);

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export function createApp({ store, mcpAuthToken = process.env.MCP_AUTH_TOKEN || '' } = {}) {
  if (!store) throw new Error('A store is required');
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, app: 'OnboardFlow', aiInside: false, mcpPath: '/mcp' });
  });

  app.get('/api/workflows', asyncRoute(async (req, res) => {
    res.json(await listWorkflows(store));
  }));

  app.post('/api/workflows', asyncRoute(async (req, res) => {
    const workflow = await createWorkflow(store, req.body);
    res.status(201).json(present(workflow));
  }));

  app.get('/api/workflows/:id', asyncRoute(async (req, res) => {
    const workflow = await getWorkflow(store, req.params.id);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    return res.json(workflow);
  }));

  app.put('/api/workflows/:id', asyncRoute(async (req, res) => {
    const workflow = await updateWorkflow(store, req.params.id, req.body);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    return res.json(present(workflow));
  }));

  app.post('/api/workflows/:id/publish', asyncRoute(async (req, res) => {
    const workflow = await publishWorkflow(store, req.params.id);
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    return res.json(present(workflow));
  }));

  app.patch('/api/workflows/:id/tasks/:taskId', asyncRoute(async (req, res) => {
    const workflow = await setTaskCompletion(store, {
      workflowId: req.params.id,
      taskId: req.params.taskId,
      completed: req.body.completed,
    });
    if (!workflow) return res.status(404).json({ error: 'Task not found' });
    return res.json(present(workflow));
  }));

  app.get('/api/reminders', asyncRoute(async (req, res) => {
    res.json(await listReminders(store));
  }));

  app.get('/api/portal/:token', asyncRoute(async (req, res) => {
    const workflow = await getPortalWorkflow(store, req.params.token);
    if (!workflow) return res.status(404).json({ error: 'Portal not found or not published' });
    return res.json(workflow);
  }));

  app.patch('/api/portal/:token/tasks/:taskId', asyncRoute(async (req, res) => {
    const workflow = await setTaskCompletion(store, {
      portalToken: req.params.token,
      taskId: req.params.taskId,
      completed: req.body.completed,
    });
    if (!workflow) return res.status(404).json({ error: 'Task not found or portal is not published' });
    return res.json(present(workflow));
  }));

  app.get('/p/:token', (req, res) => {
    // The root form also works on Windows, where sendFile can reject
    // an absolute path containing backslashes.
    res.sendFile('portal.html', { root: publicDirectory });
  });

  app.use(express.static(publicDirectory));
  registerMcpRoutes(app, store, { authToken: mcpAuthToken });

  app.get('/mcp', (req, res) => {
    res.status(405).set('Allow', 'POST').json({ error: 'MCP uses POST' });
  });
  app.delete('/mcp', (req, res) => {
    res.status(405).set('Allow', 'POST').json({ error: 'MCP uses POST' });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use((error, req, res, next) => {
    if (error?.name === 'ZodError') {
      return res.status(400).json({ error: 'Validation failed', details: error.issues });
    }
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : error.message });
  });

  return app;
}
