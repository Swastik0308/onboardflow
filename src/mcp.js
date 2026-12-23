import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import * as z from 'zod/v4';
import {
  createWorkflow,
  getWorkflow,
  listWorkflows,
  present,
  publishWorkflow,
} from './workflows.js';
import { workflowInputSchema } from './validation.js';

function toolResult(value, isError = false) {
  return {
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

function createMcpServer(store) {
  const server = new McpServer(
    { name: 'onboardflow', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );

  server.registerTool(
    'create_onboarding_workflow',
    {
      title: 'Create onboarding workflow',
      description: 'Create a real client onboarding workflow. The caller supplies all business copy and tasks; this tool only validates and stores them.',
      inputSchema: workflowInputSchema.shape,
    },
    async (input) => {
      try {
        const workflow = await createWorkflow(store, input);
        return toolResult(present(workflow));
      } catch (error) {
        return toolResult({ error: error.message }, true);
      }
    },
  );

  server.registerTool(
    'list_onboarding_workflows',
    {
      description: 'List the onboarding workflows currently stored in OnboardFlow.',
      inputSchema: {},
    },
    async () => toolResult(await listWorkflows(store)),
  );

  server.registerTool(
    'get_onboarding_workflow',
    {
      description: 'Get one onboarding workflow by its workflow ID.',
      inputSchema: { workflowId: z.string().min(1) },
    },
    async ({ workflowId }) => {
      const workflow = await getWorkflow(store, workflowId);
      return workflow
        ? toolResult(workflow)
        : toolResult({ error: 'Workflow not found' }, true);
    },
  );

  server.registerTool(
    'publish_onboarding_workflow',
    {
      description: 'Publish the client portal for an onboarding workflow.',
      inputSchema: { workflowId: z.string().min(1) },
    },
    async ({ workflowId }) => {
      const workflow = await publishWorkflow(store, workflowId);
      return workflow
        ? toolResult(present(workflow))
        : toolResult({ error: 'Workflow not found' }, true);
    },
  );

  return server;
}

export function registerMcpRoutes(app, store, { authToken } = {}) {
  const authenticate = (req, res, next) => {
    if (!authToken) return next();
    if (req.headers.authorization !== `Bearer ${authToken}`) {
      return res.status(401).json({ error: 'Unauthorized: expected a bearer token' });
    }
    return next();
  };

  app.post('/mcp', authenticate, async (req, res) => {
    const server = createMcpServer(store);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error('MCP request failed:', error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal server error' },
          id: null,
        });
      }
    }
  });
}
