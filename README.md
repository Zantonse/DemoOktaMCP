## Demo Okta MCP Web UI

This is a small React + TypeScript web application that talks directly to the Demo Okta
MCP HTTP server and orchestrates three main flows:

- Create a new demo Okta environment.
- Attach demo components to that environment using a checklist.
- Optionally apply Storytime-style branding based on a customer name and website.

### Prerequisites

- Node.js and npm installed locally.

### Install & run

```bash
npm install
npm run dev
```

By default the app expects the MCP server to be available at:

`http://demo-okta-mcp-dev-v6.us-east-1.elasticbeanstalk.com/mcp`

You can override this by setting a Vite env var:

```bash
VITE_MCP_URL="https://your-mcp-endpoint.example.com/mcp" npm run dev
```

### MCP integration

The HTTP client for the Demo Okta MCP server lives in `src/mcpClient.ts` and assumes an
MCP-over-HTTP JSON-RPC 2.0 protocol:

- `tools/call` is used to invoke tools, with a `name` and `arguments` payload.
- Tool results are expected to include a `content` array with `text` and/or `json`
  items; the client extracts a human-readable `message` and a `data` payload.

The mapping between UI actions and tool names is defined in `src/mcpConfig.ts`:

- `demo_okta_create_environment`
- `demo_okta_list_components`
- `demo_okta_attach_components`
- `demo_okta_apply_branding`

If your Demo Okta MCP server uses different tool names, adjust them in `src/mcpConfig.ts`
without touching the rest of the UI.

### High-level UI flow

- Step 1 – **Create environment**: `EnvironmentForm` collects customer name / website
  and other hints, then calls `createDemoEnvironment` via MCP.
- Step 2 – **Attach components**: `ComponentChecklist` loads available components with
  `listAvailableComponents`, presents them as a checklist, and calls
  `attachComponentsToEnvironment` with the selected IDs.
- Step 3 – **Branding (optional)**: `BrandingStep` gathers branding inputs and calls
  `applyBrandingToStorytime` so the MCP server can configure Storytime.

### Tests

Vitest is configured as a dev dependency; you can add tests under `src` and run:

```bash
npm test
```


