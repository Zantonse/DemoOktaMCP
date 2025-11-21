export interface DemoEnvironment {
  id?: string;
  name?: string;
  label?: string;
  url?: string;
  adminUrl?: string;
  notes?: string;
  // Raw payload in case the MCP server returns additional properties
  raw?: unknown;
}

export interface DemoComponent {
  id: string;
  name: string;
  description?: string;
  category?: string;
  recommended?: boolean;
  tags?: string[];
  similarity?: number;
}

export interface BrandingRequest {
  customerName: string;
  customerWebsite?: string;
  applyToStorytime: boolean;
}

export interface McpToolCallResult<T = unknown> {
  /** A human readable summary, if the tool returns one */
  message?: string;
  /** Machine friendly payload */
  data?: T;
}

// MCP Action Request/Response Types

export interface ProvisionDemoEnvironmentRequest {
  demoType: "opportunity" | "enablement";
  idpType: "customer-identity" | "workforce-identity" | "okta-customer-identity";
  idpVariant?: string;
  demoName?: string;
  label?: string;
}

export interface ProvisionDemoEnvironmentResponse {
  // Some MCP servers may return demoName, name, or id – keep this loose and
  // let the UI derive a stable identifier defensively.
  demoName?: string;
  name?: string;
  id?: string;
  label?: string;
  url?: string;
  adminUrl?: string;
  notes?: string;
}

export interface ComponentSearchRequest {
  query: string;
  topK?: number;
  minSimilarity?: number;
}

export interface ComponentSearchResponse {
  components: DemoComponent[];
}

export interface ComponentSettingsAnalysis {
  componentId: string;
  fields: Array<{
    name: string;
    description: string;
    type: string;
    required: boolean;
    defaultValue?: unknown;
    recommendations?: string[];
  }>;
}

export interface AttachComponentRequest {
  demoName: string;
  componentId: string;
  configMode: "quick-start" | "quick-start-confirmed" | "custom" | "analyze-only";
  customSettings?: Record<string, unknown>;
}

export interface AttachComponentResponse {
  success: boolean;
  message?: string;
}

export interface AttachComponentsRequest {
  demoName: string;
  components: string[];
}

export interface FindDemoRequest {
  searchTerm: string;
}

export interface FindDemoResponse {
  demoName?: string;
  label?: string;
}

// UI State Types

export type ConfigMode = "quick-start" | "custom";

export interface ComponentAttachmentState {
  componentId: string;
  attached: boolean;
  mode?: ConfigMode;
  customSettings?: Record<string, unknown>;
  error?: string;
}


