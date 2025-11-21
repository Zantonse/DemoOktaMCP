import React, { useEffect, useMemo, useState } from "react";
import type {
  ComponentAttachmentState,
  ConfigMode,
  DemoComponent,
  DemoEnvironment
} from "../types";
import {
  attachComponentWithSmartSettings,
  attachComponentsToDemo,
  listAvailableComponents,
  searchComponents
} from "../mcpClient";

interface ComponentChecklistProps {
  environment: DemoEnvironment | null;
  onComponentsAttached?: (count: number) => void;
}

export const ComponentChecklist: React.FC<ComponentChecklistProps> = ({
  environment,
  onComponentsAttached
}) => {
  const [components, setComponents] = useState<DemoComponent[]>([]);
  const [allComponents, setAllComponents] = useState<DemoComponent[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [attachmentStates, setAttachmentStates] = useState<
    Map<string, ComponentAttachmentState>
  >(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isAttaching, setIsAttaching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [naturalLanguageQuery, setNaturalLanguageQuery] = useState("");
  const [configMode, setConfigMode] = useState<ConfigMode>("quick-start");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [useRecommendedList, setUseRecommendedList] = useState(false);

  // Load all components on mount and enrich with names/details
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      // Clear attachment states when loading fresh components
      setAttachmentStates(new Map());
      
      try {
        const result = await listAvailableComponents();
        if (!cancelled) {
          const loadedComponents = result.data ?? [];
          
          // Enrich components with names/details using find_relevant_components
          // Try multiple broad queries to get component metadata
          try {
            const enrichmentQueries = ["all", "components", "demo", "okta"];
            let enrichedComponents: DemoComponent[] | null = null;
            
            for (const query of enrichmentQueries) {
              try {
                const enrichedResult = await searchComponents({
                  query,
                  topK: 100,
                  minSimilarity: 0.1
                });
                
                if (import.meta.env.DEV) {
                  console.log(`Enrichment query "${query}" result:`, enrichedResult);
                }
                
                if (enrichedResult.data?.components && enrichedResult.data.components.length > 0) {
                  enrichedComponents = enrichedResult.data.components;
                  if (import.meta.env.DEV) {
                    console.log(`Found ${enrichedComponents.length} enriched components with query "${query}"`);
                    console.log("Sample enriched component:", enrichedComponents[0]);
                  }
                  break; // Found results, stop trying
                }
              } catch (queryErr) {
                console.warn(`Enrichment query "${query}" failed:`, queryErr);
                // Try next query
                continue;
              }
            }
            
            if (enrichedComponents && enrichedComponents.length > 0) {
              // Create a map of id -> enriched component
              const enrichedMap = new Map(
                enrichedComponents.map(c => [c.id, c])
              );
              
              // Merge: use enriched data if available, otherwise keep the basic component
              const enriched = loadedComponents.map(comp => {
                const enrichedComp = enrichedMap.get(comp.id);
                if (enrichedComp && enrichedComp.name) {
                  // Only use enriched data if it has a name
                  return {
                    ...comp,
                    ...enrichedComp,
                    id: comp.id // Ensure id is preserved
                  };
                }
                return comp;
              });
              
              setAllComponents(enriched);
              setComponents(enriched);
            } else {
              // If enrichment didn't work, just use the basic list
              console.warn("No enriched components found after trying all queries");
              setAllComponents(loadedComponents);
              setComponents(loadedComponents);
            }
          } catch (enrichErr) {
            // If enrichment fails, just use the basic list
            console.warn("Failed to enrich components with names:", enrichErr);
            setAllComponents(loadedComponents);
            setComponents(loadedComponents);
          }
          
          setStatusMessage(
            result.message ??
              `Loaded ${loadedComponents.length} components from the library.`
          );
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load components from MCP server."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Search for components when query changes (debounced) in recommended mode.
  // When not using the recommended list, we keep components/allComponents as-is
  // and only filter locally via `filteredComponents`.
  useEffect(() => {
    if (!useRecommendedList) {
      // In non-recommended mode, do not call the MCP search – just rely on the
      // locally loaded component library and client-side filtering.
      return;
    }

    if (!naturalLanguageQuery.trim()) {
      // When the demo use case is cleared, restore the full list
      setComponents(allComponents);
      setStatusMessage(null);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      try {
        const result = await searchComponents({
          query: naturalLanguageQuery,
          topK: 10,
          minSimilarity: 0.3
        });
        if (result.data?.components) {
          setComponents(result.data.components);
          setStatusMessage(
            result.message ??
              `Found ${result.data.components.length} relevant components for this demo use case.`
          );
        }
      } catch (err) {
        console.error(err);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to search components."
        );
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [naturalLanguageQuery, useRecommendedList, allComponents]);

  const toggleComponent = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    );
  };

  const handleSelectRecommended = () => {
    const recommendedIds = components
      .filter((c) => c.recommended)
      .map((c) => c.id);
    setSelectedIds(recommendedIds);
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleAttach = async () => {
    if (!environment?.name && !environment?.id) {
      setError(
        "Demo name is missing. Re-run step 1 so the MCP server can return a demo identifier."
      );
      return;
    }
    if (!selectedIds.length) {
      setError("Select at least one component to attach.");
      return;
    }

    const demoName = environment.name || environment.id;
    if (!demoName) {
      setError("Demo name is required.");
      return;
    }

    setIsAttaching(true);
    setError(null);
    setStatusMessage(null);

    try {
      // Use batch attachment for quick-start mode
      if (configMode === "quick-start") {
        const result = await attachComponentsToDemo({
          demoName,
          components: selectedIds
        });

        // Parse the response to check for already-attached components
        let resultData: any = result.data;
        if (!resultData && typeof result.message === "string") {
          try {
            resultData = JSON.parse(result.message);
          } catch {
            // If parsing fails, treat as success
          }
        }

        const newStates = new Map(attachmentStates);
        const attached: string[] = [];
        const alreadyAttached: string[] = [];
        const failed: string[] = [];

        if (import.meta.env.DEV) {
          console.log("Attachment result:", result);
          console.log("Parsed resultData:", resultData);
        }

        if (resultData?.componentResults) {
          for (const compResult of resultData.componentResults) {
            const compId = compResult.componentId;
            if (import.meta.env.DEV) {
              console.log(`Component ${compId} result:`, compResult);
            }
            
            if (compResult.status === "success") {
              attached.push(compId);
              newStates.set(compId, {
                componentId: compId,
                attached: true,
                mode: "quick-start"
              });
            } else if (
              compResult.statusCode === 409 &&
              compResult.error &&
              compResult.error.toLowerCase().includes("already attached")
            ) {
              // Only treat as "already attached" if we have BOTH 409 status AND the error message
              alreadyAttached.push(compId);
              newStates.set(compId, {
                componentId: compId,
                attached: true,
                mode: "quick-start"
              });
            } else {
              failed.push(compId);
              newStates.set(compId, {
                componentId: compId,
                attached: false,
                mode: "quick-start",
                error: compResult.error || "Failed to attach"
              });
            }
          }
        } else {
          // Fallback: assume all succeeded if we can't parse the response
          selectedIds.forEach((id) => {
            attached.push(id);
            newStates.set(id, {
              componentId: id,
              attached: true,
              mode: "quick-start"
            });
          });
        }

        setAttachmentStates(newStates);
        onComponentsAttached?.(attached.length + alreadyAttached.length);

        // Build a helpful status message
        const parts: string[] = [];
        if (attached.length > 0) {
          parts.push(`${attached.length} attached`);
        }
        if (alreadyAttached.length > 0) {
          parts.push(`${alreadyAttached.length} were already attached`);
        }
        if (failed.length > 0) {
          parts.push(`${failed.length} failed`);
        }

        if (failed.length > 0) {
          setError(
            `Attachment completed: ${parts.join(", ")}. Check individual components for details.`
          );
        } else {
          setStatusMessage(
            `Attachment completed: ${parts.join(", ")}.`
          );
        }
      } else {
        // Attach components one by one with custom settings
        const results: string[] = [];
        const alreadyAttached: string[] = [];
        const errors: string[] = [];
        const newStates = new Map(attachmentStates);

        for (const componentId of selectedIds) {
          try {
            const state = attachmentStates.get(componentId);
            const result = await attachComponentWithSmartSettings({
              demoName,
              componentId,
              configMode: "custom",
              customSettings: state?.customSettings
            });
            
            // Check if the response indicates already attached
            let resultData: any = result.data;
            if (!resultData && typeof result.message === "string") {
              try {
                resultData = JSON.parse(result.message);
              } catch {
                // If parsing fails, treat as success
              }
            }
            
            // Strict check: require BOTH 409 status AND "already attached" message
            const isAlreadyAttached =
              resultData?.statusCode === 409 &&
              resultData?.error &&
              resultData.error.toLowerCase().includes("already attached");

            if (isAlreadyAttached) {
              alreadyAttached.push(componentId);
              newStates.set(componentId, {
                componentId,
                attached: true,
                mode: "custom",
                customSettings: state?.customSettings
              });
            } else {
              results.push(componentId);
              newStates.set(componentId, {
                componentId,
                attached: true,
                mode: "custom",
                customSettings: state?.customSettings
              });
            }
          } catch (err) {
            const errorMsg = err instanceof Error ? err.message : "Failed";
            // Strict check: require BOTH 409 indicator AND "already attached" text
            const isAlreadyAttached =
              errorMsg.toLowerCase().includes("already attached") &&
              errorMsg.includes("409");

            if (isAlreadyAttached) {
              alreadyAttached.push(componentId);
              newStates.set(componentId, {
                componentId,
                attached: true,
                mode: "custom",
                customSettings: attachmentStates.get(componentId)?.customSettings
              });
            } else {
              errors.push(`${componentId}: ${errorMsg}`);
              newStates.set(componentId, {
                componentId,
                attached: false,
                mode: "custom",
                error: errorMsg
              });
            }
          }
        }

        setAttachmentStates(newStates);
        onComponentsAttached?.(results.length + alreadyAttached.length);

        // Build a helpful status message
        const parts: string[] = [];
        if (results.length > 0) {
          parts.push(`${results.length} attached`);
        }
        if (alreadyAttached.length > 0) {
          parts.push(`${alreadyAttached.length} were already attached`);
        }
        if (errors.length > 0) {
          parts.push(`${errors.length} failed`);
        }

        if (errors.length > 0) {
          setError(
            `Attachment completed: ${parts.join(", ")}. ${errors.length > 0 ? `Errors: ${errors.join("; ")}` : ""}`
          );
        } else {
      setStatusMessage(
            `Attachment completed: ${parts.join(", ")}.`
      );
        }
      }
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to attach components to demo."
      );
    } finally {
      setIsAttaching(false);
    }
  };

  const filteredComponents = useMemo(() => {
    if (!naturalLanguageQuery.trim()) return components;
    const q = naturalLanguageQuery.toLowerCase();
    return components.filter((c) => {
      return (
        c.name.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q) ||
        (c.category ?? "").toLowerCase().includes(q) ||
        (c.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [components, naturalLanguageQuery]);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">Attach components to this environment</div>
          <div className="panel-subtitle">
            Search for capabilities like &quot;email verification&quot; or
            &quot;social login&quot;, then select what you want to demo.
          </div>
        </div>
        <div className="badge-soft">
          <span>Step 2 of 3</span>
        </div>
      </div>

      {!environment && (
        <div className="status-chip error" style={{ marginBottom: 8 }}>
          <span className="status-dot error" />
          Create a demo environment in step 1 first. The MCP server needs a
          demo name to attach components to.
        </div>
      )}

      <div className="components-layout">
        <div>
          <div className="form-field">
            <label htmlFor="nlQuery">What do you want to demonstrate?</label>
            <input
              id="nlQuery"
              className="input"
              value={naturalLanguageQuery}
              onChange={(e) => setNaturalLanguageQuery(e.target.value)}
              placeholder='e.g. "email verification", "progressive profiling", "social login"'
              disabled={isSearching}
            />
            <small>
              {useRecommendedList
                ? naturalLanguageQuery.trim()
                  ? "Requesting an AI-recommended component list from the MCP server based on this demo use case…"
                  : "Describe your demo use case to get an AI-recommended component list, or turn this off to browse everything."
                : naturalLanguageQuery.trim()
                  ? "This filters the loaded component library locally."
                  : "Browse all components or filter them by typing a phrase."}
            </small>
          </div>

          <div className="form-field">
            <span>Recommendation mode</span>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={useRecommendedList}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  setUseRecommendedList(enabled);
                  setStatusMessage(null);
                  setError(null);
                  if (!enabled) {
                    // When turning off recommended mode, restore the full list
                    setComponents(allComponents);
                  }
                }}
              />
              <span>
                Use AI-recommended list based on demo use case
                <br />
                <small className="muted">
                  When enabled, the MCP server suggests components based on the
                  demo use case you enter above. Otherwise you&apos;ll browse
                  the full component library.
                </small>
              </span>
            </label>
          </div>

          <div className="form-field">
            <span>Attachment mode</span>
            <label className="checkbox-row">
              <input
                type="radio"
                name="configMode"
                checked={configMode === "quick-start"}
                onChange={() => setConfigMode("quick-start")}
              />
              <span>
                Quick-start (use default settings)
                <br />
                <small className="muted">
                  Attach components with recommended default configurations.
                </small>
              </span>
            </label>
            <label className="checkbox-row">
              <input
                type="radio"
                name="configMode"
                checked={configMode === "custom"}
                onChange={() => setConfigMode("custom")}
              />
              <span>
                Custom (configure each component)
                <br />
                <small className="muted">
                  Attach components with custom settings (requires configuration per component).
                </small>
              </span>
            </label>
          </div>

          <div className="components-list">
            {(isLoading || isSearching) && (
              <div className="muted">
                {isSearching
                  ? "Searching components via MCP server…"
                  : "Loading components from MCP server…"}
              </div>
            )}
            {!isLoading && !isSearching && filteredComponents.length === 0 && (
              <div className="muted">
                {naturalLanguageQuery.trim()
                  ? "No components match that description. Try a different phrase or clear the search."
                  : "No components available. Check your MCP server connection."}
              </div>
            )}
            {filteredComponents.map((component) => {
              const selected = selectedIds.includes(component.id);
              const attachmentState = attachmentStates.get(component.id);
              const isAttached = attachmentState?.attached ?? false;
              return (
                <label
                  key={component.id}
                  className="component-card"
                  style={{
                    borderColor: isAttached
                      ? "rgba(34, 197, 94, 0.9)"
                      : selected
                      ? "rgba(52, 211, 153, 0.9)"
                      : undefined,
                    background: isAttached
                      ? "linear-gradient(to right, rgba(34, 197, 94, 0.15), rgba(15, 23, 42, 0.95))"
                      : selected
                      ? "linear-gradient(to right, rgba(34, 197, 94, 0.1), rgba(15, 23, 42, 0.95))"
                      : undefined
                  }}
                >
                  <div className="component-header-row">
                    <div className="component-name">
                      {component.name}
                      {isAttached && (
                        <span style={{ marginLeft: 8, fontSize: "0.85em", color: "rgba(34, 197, 94, 0.9)" }}>
                          ✓ Attached
                        </span>
                      )}
                    </div>
                    <div className="component-category">
                      {component.category ?? "Uncategorized"}
                    </div>
                  </div>
                  {component.description && (
                    <div className="muted">{component.description}</div>
                  )}
                  {component.similarity !== undefined && (
                    <div className="muted" style={{ fontSize: "0.85em" }}>
                      Relevance: {Math.round(component.similarity * 100)}%
                    </div>
                  )}
                  <div className="component-meta">
                    {component.recommended && (
                      <span>Recommended for Storytime</span>
                    )}
                    {component.tags &&
                      component.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                  {attachmentState?.error && (
                    <div className="status-chip error" style={{ marginTop: 8 }}>
                      <span className="status-dot error" />
                      {attachmentState.error}
                    </div>
                  )}
                  <div className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleComponent(component.id)}
                      disabled={isAttached}
                    />
                    <span>
                      {isAttached
                        ? "Already attached"
                        : "Attach to this demo"}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <div className="panel-subtitle" style={{ marginBottom: 8 }}>
            Selection summary
          </div>

          <div className="env-summary">
            <div className="env-summary-row">
              <span className="env-summary-label">Demo name</span>
              <span className="env-summary-value">
                {environment?.name ?? environment?.id ?? "Not yet provisioned"}
              </span>
            </div>
            <div className="env-summary-row">
              <span className="env-summary-label">Selected components</span>
              <span className="env-summary-value">
                {selectedIds.length} of {components.length || "?"}
              </span>
            </div>
            <div className="env-summary-row">
              <span className="env-summary-label">Attached components</span>
              <span className="env-summary-value">
                {Array.from(attachmentStates.values()).filter((s) => s.attached).length}
              </span>
            </div>
            {selectedIds.length > 0 && (
              <div className="env-summary-row">
                <span className="env-summary-label">Names</span>
                <span className="env-summary-value">
                  {components
                    .filter((c) => selectedIds.includes(c.id))
                    .map((c) => c.name)
                    .join(", ")}
                </span>
              </div>
            )}
          </div>

          <div className="actions-row" style={{ marginTop: 12 }}>
            <div className="status-row">
              {error && (
                <span className="status-chip error">
                  <span className="status-dot error" />
                  {error}
                </span>
              )}
              {statusMessage && !error && (
                <span className="status-chip success">
                  <span className="status-dot success" />
                  {statusMessage}
                </span>
              )}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="button-secondary"
                disabled={!components.length}
                onClick={handleSelectRecommended}
              >
                Use recommended set
              </button>
              <button
                type="button"
                className="button-ghost"
                disabled={!selectedIds.length}
                onClick={handleClearSelection}
              >
                Clear
              </button>
              <button
                type="button"
                className="button-primary"
                disabled={!environment || isAttaching || !selectedIds.length}
                onClick={handleAttach}
              >
                {isAttaching ? "Attaching…" : "Attach selected"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


