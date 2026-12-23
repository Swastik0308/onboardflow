# OnboardFlow

OnboardFlow is a small client-onboarding business built for the Volopay Product & Tech assignment. Claude creates the onboarding plan through MCP; the app only validates, stores, edits, publishes, and serves it. There is no model provider, AI SDK, or AI API key in the application.

## What is included

- **MCP endpoint:** `POST /mcp`
- **MCP tools:**
  - `create_onboarding_workflow`
  - `list_onboarding_workflows`
  - `get_onboarding_workflow`
  - `publish_onboarding_workflow`
- **Owner dashboard:** workflow list, progress, live-portal status, and a deterministic reminder queue.
- **Editor:** change client details, welcome copy, service, dates, and tasks; publish or unpublish the portal.
- **Client portal:** a shareable `/p/:token` page where the client can complete tasks.
- **Persistence:** atomic JSON-file storage in `data/onboardflow.json`.

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run seed
npm start
```

Open:

- Dashboard: http://localhost:3000
- MCP endpoint: http://localhost:3000/mcp
- The seed command prints a sample client-portal URL.

`npm run seed` is safe to run repeatedly; it reuses the sample workflow instead of adding duplicates. To start with an empty workspace, remove `data/onboardflow.json` before seeding.

## Connect Claude

Add OnboardFlow as a **remote MCP server** using your Claude client's MCP connection flow:

```text
URL: http://localhost:3000/mcp
```

If you set `MCP_AUTH_TOKEN`, also provide this header through the client's remote-server settings:

```text
Authorization: Bearer your-token
```

A demo request for Claude:

```text
Use create_onboarding_workflow to create an onboarding plan for Acme & Co.
My business is Northstar Studio and the service is Brand refresh and launch.
Start date: today. Publish the portal.
Welcome message: Welcome to your onboarding hub. Complete these steps and we will keep everything moving.
Tasks:
1. Book the kickoff call, due today.
2. Share brand assets, due in two days.
3. Approve the launch checklist, due in seven days.
```

Claude supplies the structured fields. OnboardFlow does not interpret the request with a model; it validates the fields and saves the result.

## Configuration

Copy `.env.example` values into your process environment as needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address |
| `DATA_FILE` | `data/onboardflow.json` | Persistent JSON file |
| `MCP_AUTH_TOKEN` | unset | Require a bearer token for `/mcp` when set |

The owner dashboard and client portal intentionally have no login in this first version, so the assignment reviewers can open them without test credentials. Add authentication before using this as a production multi-tenant service.

## Tests

```bash
npm test
```

The integration tests cover REST creation and editing, publishing, portal task completion, reminders, persistence, MCP initialization and tool calls, MCP authentication, validation, and the absence of AI provider dependencies.

## Deploy for the assignment

Deploy the Node process to a public HTTPS host and expose both the web routes and `/mcp`. Use a persistent disk for `DATA_FILE`, set `HOST=0.0.0.0`, and configure `MCP_AUTH_TOKEN` before sharing the MCP URL publicly. The submission needs:

1. The public dashboard URL.
2. The public MCP URL and connection instructions.
3. A sample published portal URL.
4. The recorded five-minute pitch.

Deployment was not performed as part of the local build.

## Deliberate first-version scope

- JSON storage is enough for a small assignment demo, not a high-concurrency production database.
- Reminders are an in-app deterministic queue; email/SMS delivery is not configured.
- The owner dashboard is not authenticated yet.
- These limitations do not add any AI dependency or AI runtime behavior.
