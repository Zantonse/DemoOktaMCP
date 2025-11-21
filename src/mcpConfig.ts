export const MCP_BASE_URL =
  (import.meta as any).env?.VITE_MCP_URL ??
  "http://demo-okta-mcp-dev-v6.us-east-1.elasticbeanstalk.com/mcp";

/**
 * Central place to map the high-level actions in this UI to the underlying
 * Demo Okta MCP tools. These names must match the tool IDs exposed by the
 * `demoOkta` MCP server exactly.
 *
 * From your MCP tool list:
 *   - provision_demo_environment
 *   - attach_components_to_demo
 *   - find_relevant_components
 *   - list_available_components
 *   - find_demo_by_name_or_label
 *   - attach_component_with_smart_settings
 *   - analyze_component_settings
 */
export const TOOL_NAMES = {
  // STEP 1 – Create demo environment
  provisionDemoEnvironment: "provision_demo_environment",

  // STEP 2 – Components
  attachComponentsToDemo: "attach_components_to_demo",
  findRelevantComponents: "find_relevant_components",
  listAvailableComponents: "list_available_components",

  // STEP 2 (optional helpers)
  findDemoByNameOrLabel: "find_demo_by_name_or_label",
  attachComponentWithSmartSettings: "attach_component_with_smart_settings",
  analyzeComponentSettings: "analyze_component_settings"
} as const;


