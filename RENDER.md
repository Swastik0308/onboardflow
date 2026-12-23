# Render deployment

The selected configuration is the **Render free tier** in `render.yaml`.

## Important limitation

Render free web services can spin down after inactivity, and their filesystem is ephemeral. OnboardFlow currently stores data in `data/onboardflow.json`, so workflow data may be lost after a spin-down or redeploy. A persistent disk requires a paid Render plan. This limitation was accepted when the free-tier option was selected.

## Deploy from a Git repository

1. Initialize and commit the project locally, then push it to a GitHub repository you control.
2. In Render, create a **Web Service** and connect that repository.
3. Use the settings in `render.yaml`:
   - Runtime: Node
   - Build command: `npm ci`
   - Start command: `npm start`
   - `HOST=0.0.0.0`
   - `DATA_FILE=data/onboardflow.json`
   - `NODE_VERSION=22.12.0`
4. Generate or set `MCP_AUTH_TOKEN` in Render's environment settings. Do not commit the token to Git.
5. Deploy and open the generated `onrender.com` URL.

The public addresses will be:

```text
App:  https://your-app.onrender.com/
MCP:  https://your-app.onrender.com/mcp
```

For Claude Free, use the public HTTPS MCP URL, not `localhost`. If `MCP_AUTH_TOKEN` is set, configure the connector to send it as `Authorization: Bearer <token>`.

No deployment has been performed yet; a Git repository and Render account access are still required.
