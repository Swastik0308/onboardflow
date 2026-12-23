import { createApp } from './app.js';
import { Store } from './store.js';

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
const store = new Store(process.env.DATA_FILE || 'data/onboardflow.json');

await store.init();
const app = createApp({ store });
const server = app.listen(port, host, () => {
  console.log(`OnboardFlow is running at http://localhost:${port}`);
  console.log(`MCP endpoint: http://localhost:${port}/mcp`);
  console.log('No AI provider or AI API key is used by this app.');
});

async function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
