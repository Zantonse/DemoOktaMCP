import { MCP_BASE_URL, TOOL_NAMES } from "./mcpConfig";
import type {
  AttachComponentRequest,
  AttachComponentResponse,
  AttachComponentsRequest,
  ComponentSearchRequest,
  ComponentSearchResponse,
  ComponentSettingsAnalysis,
  DemoComponent,
  DemoEnvironment,
  FindDemoRequest,
  FindDemoResponse,
  McpToolCallResult,
  ProvisionDemoEnvironmentRequest,
  ProvisionDemoEnvironmentResponse
} from "./types";

interface JsonRpcRequest<TParams = unknown> {
  jsonrpc: "2.0";
  id: string;
  method: string;
  params?: TParams;
}

interface JsonRpcResponse<TResult = unknown> {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: TResult;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

interface ToolsCallParams {
  name: string;
  arguments?: unknown;
}

interface ToolsCallResult<TPayload = unknown> {
  content: Array<{
    type: string;
    text?: string;
    json?: TPayload;
  }>;
}

let requestCounter = 0;
let initializePromise: Promise<void> | null = null;
let mcpSessionId: string | null = null;

interface InitializeParams {
  clientInfo: { name: string; version: string };
  protocolVersion: string;
  capabilities: { tools: Record<string, unknown> };
}

interface InitializeResult {
  // The server may return capabilities; we keep this loose for now
  capabilities?: unknown;
}

async function initializeIfNeeded(): Promise<void> {
  if (initializePromise) return initializePromise;

  initializePromise = (async () => {
    await callJsonRpc<InitializeResult, InitializeParams>("initialize", {
      clientInfo: { name: "demo-okta-mcp-web", version: "1.0.0" },
      // MCP protocol version expected by the Demo Okta server
      protocolVersion: "2024-11-05",
      // Advertise minimal capabilities; many MCP servers expect this field
      capabilities: { tools: {} }
    });
  })();

  try {
    await initializePromise;
  } catch (err) {
    // Allow retry on next call if initialization failed
    initializePromise = null;
    throw err;
  }
}

async function callJsonRpc<TResult, TParams = unknown>(
  method: string,
  params?: TParams
): Promise<TResult> {
  const id = `web-ui-${++requestCounter}`;

  const payload: JsonRpcRequest<TParams> = {
    jsonrpc: "2.0",
    id,
    method,
    params
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    // MCP-over-HTTP: server expects clients to accept both JSON and SSE streams
    Accept: "application/json, text/event-stream"
  };

  // If the server has issued an MCP session ID, send it back so the server
  // recognises this client as an already-initialised session.
  if (mcpSessionId) {
    headers["mcp-session-id"] = mcpSessionId;
  }

  const response = await fetch(MCP_BASE_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `MCP HTTP error ${response.status} ${response.statusText}${
        text ? ` – ${text}` : ""
      }`
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const sessionHeader = response.headers.get("mcp-session-id");
  if (sessionHeader) {
    mcpSessionId = sessionHeader;
  }

  // The Demo Okta MCP server returns Server-Sent Events (SSE) for MCP responses.
  // When we see text/event-stream we need to parse the event stream and extract
  // the JSON-RPC payload from the data: lines.
  if (contentType.includes("text/event-stream")) {
    const text = await response.text();
    const lines = text.split(/\r?\n/);
    const dataLines = lines
      .filter((line) => line.startsWith("data: "))
      .map((line) => line.substring("data: ".length).trim())
      .filter((line) => line.length > 0);

    if (!dataLines.length) {
      throw new Error("MCP SSE response missing data field");
    }

    // Use the last data event as the effective JSON-RPC response
    const lastData = dataLines[dataLines.length - 1];
    let json: JsonRpcResponse<TResult>;

    try {
      json = JSON.parse(lastData) as JsonRpcResponse<TResult>;
    } catch (err) {
      throw new Error(
        `Failed to parse MCP SSE data as JSON: ${String(err)} – raw data: ${lastData}`
      );
    }

    if (json.error) {
      throw new Error(
        `MCP error ${json.error.code}: ${json.error.message}${
          json.error.data ? ` – ${JSON.stringify(json.error.data)}` : ""
        }`
      );
    }

    if (!("result" in json)) {
      throw new Error("MCP response missing result");
    }

    return json.result as TResult;
  }

  // Fallback: standard JSON HTTP response
  const json = (await response.json()) as JsonRpcResponse<TResult>;

  if (json.error) {
    throw new Error(
      `MCP error ${json.error.code}: ${json.error.message}${
        json.error.data ? ` – ${JSON.stringify(json.error.data)}` : ""
      }`
    );
  }

  if (!("result" in json)) {
    throw new Error("MCP response missing result");
  }

  return json.result as TResult;
}

async function callTool<TPayload = unknown>(
  name: string,
  args: unknown
): Promise<McpToolCallResult<TPayload>> {
  await initializeIfNeeded();

  const result = await callJsonRpc<ToolsCallResult<TPayload>, ToolsCallParams>(
    "tools/call",
    {
      name,
      arguments: args
    }
  );

  let message: string | undefined;
  let data: TPayload | undefined;

  for (const item of result.content) {
    if (item.type === "text" && item.text && !message) {
      message = item.text;
    }
    if (item.type === "json" && item.json && data === undefined) {
      data = item.json;
    }
  }

  return { message, data };
}

// High-level MCP service functions for React components

/**
 * Provision a new demo environment
 */
export async function provisionDemoEnvironment(
  request: ProvisionDemoEnvironmentRequest
): Promise<McpToolCallResult<ProvisionDemoEnvironmentResponse>> {
  const result = await callTool<ProvisionDemoEnvironmentResponse>(
    TOOL_NAMES.provisionDemoEnvironment,
    request
  );
  return result;
}

/**
 * Search for relevant components using natural language query
 */
export async function searchComponents(
  request: ComponentSearchRequest
): Promise<McpToolCallResult<ComponentSearchResponse>> {
  const result = await callTool<ComponentSearchResponse>(
    TOOL_NAMES.findRelevantComponents,
    {
      query: request.query,
      topK: request.topK ?? 5,
      minSimilarity: request.minSimilarity ?? 0.45
    }
  );
  
  // Normalize response - MCP may return components directly or wrapped
  if (result.data && Array.isArray(result.data)) {
    return {
      message: result.message,
      data: { components: result.data as DemoComponent[] }
    };
  }
  
  return result;
}

/**
 * Analyze component settings to understand what can be configured
 */
export async function analyzeComponentSettings(
  componentId: string
): Promise<McpToolCallResult<ComponentSettingsAnalysis>> {
  return await callTool<ComponentSettingsAnalysis>(
    TOOL_NAMES.analyzeComponentSettings,
    { componentId }
  );
}

/**
 * Attach a component to a demo with smart settings
 */
export async function attachComponentWithSmartSettings(
  request: AttachComponentRequest
): Promise<McpToolCallResult<AttachComponentResponse>> {
  // Clean customSettings to remove any USE_DEFAULT placeholders
  const cleanedSettings = request.customSettings
    ? Object.fromEntries(
        Object.entries(request.customSettings).filter(
          ([_, value]) => value !== "USE_DEFAULT" && value !== undefined
        )
      )
    : undefined;

  const result = await callTool<AttachComponentResponse>(
    TOOL_NAMES.attachComponentWithSmartSettings,
    {
      demoName: request.demoName,
      componentId: request.componentId,
      configMode: request.configMode,
      ...(cleanedSettings && Object.keys(cleanedSettings).length > 0
        ? { customSettings: cleanedSettings }
        : {})
    }
  );
  
  return result;
}

/**
 * List all available components
 */
export async function listAvailableComponents(): Promise<
  McpToolCallResult<DemoComponent[]>
> {
  // The MCP server is currently returning the payload as text that looks like:
  // { "summary": "...", "components": [ { "id": "..." }, ... ] }
  const rawResult = await callTool<unknown>(
    TOOL_NAMES.listAvailableComponents,
    {}
  );

  let message = rawResult.message;
  let data: any = rawResult.data;

  // If data is missing but the message looks like JSON, try to parse it
  if (!data && typeof message === "string") {
    try {
      const parsed = JSON.parse(message);
      data = parsed;
      if (parsed && typeof parsed.summary === "string") {
        message = parsed.summary;
      }
    } catch {
      // If parsing fails, just fall through and treat it as no data
    }
  }

  // Handle the `{ summary, components: [...] }` shape
  if (data && Array.isArray((data as any).components)) {
    const comps = (data as any).components as Array<Record<string, any>>;

    const mapped: DemoComponent[] = comps.map((c) => ({
      id: String(c.id),
      // The MCP payload only guaranteed id; use id as a fallback name
      name: typeof c.name === "string" && c.name.trim().length > 0
        ? c.name
        : String(c.id),
      description: typeof c.description === "string" ? c.description : undefined,
      category: typeof c.category === "string" ? c.category : undefined,
      recommended: typeof c.recommended === "boolean" ? c.recommended : undefined,
      tags: Array.isArray(c.tags)
        ? c.tags.map((t: unknown) => String(t))
        : undefined
    }));

    return {
      message,
      data: mapped
    };
  }

  // Fallback: if the server ever returns a raw array of DemoComponent-like objects
  if (Array.isArray(data)) {
    return {
      message,
      data: data as DemoComponent[]
    };
  }

  // No usable components
  return {
    message: message ?? "No components returned by MCP server.",
    data: []
  };
}

/**
 * Find a demo by name or label
 */
export async function findDemoByNameOrLabel(
  request: FindDemoRequest
): Promise<McpToolCallResult<FindDemoResponse>> {
  return await callTool<FindDemoResponse>(
    TOOL_NAMES.findDemoByNameOrLabel,
    request
  );
}

/**
 * Attach multiple components to a demo (batch operation)
 */
export async function attachComponentsToDemo(
  request: AttachComponentsRequest
): Promise<McpToolCallResult> {
  return await callTool(
    TOOL_NAMES.attachComponentsToDemo,
    request
  );
}

// Legacy compatibility functions (deprecated - use new functions above)
// These are kept temporarily for backward compatibility during migration

export async function createDemoEnvironment(
  payload: Record<string, unknown>
): Promise<McpToolCallResult<DemoEnvironment>> {
  // Map old payload format to new format
  const request: ProvisionDemoEnvironmentRequest = {
    demoType: (payload.demoType as "opportunity" | "enablement") ?? "opportunity",
    idpType: (payload.idpType as "customer-identity" | "workforce-identity" | "okta-customer-identity") ?? "customer-identity",
    idpVariant: payload.idpVariant as string | undefined,
    demoName: payload.demoName as string | undefined,
    label: payload.label as string | undefined
  };
  
  const result = await provisionDemoEnvironment(request);
  
  // Convert to old format
  return {
    message: result.message,
    data: {
      id: result.data?.demoName,
      name: result.data?.demoName,
      label: result.data?.label,
      raw: result.data
    } as DemoEnvironment
  };
}


