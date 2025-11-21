import React, { useState } from "react";
import type { DemoEnvironment } from "../types";
import { provisionDemoEnvironment } from "../mcpClient";

interface EnvironmentFormProps {
  onEnvironmentCreated(env: DemoEnvironment): void;
  existingEnvironment?: DemoEnvironment | null;
}

export const EnvironmentForm: React.FC<EnvironmentFormProps> = ({
  onEnvironmentCreated,
  existingEnvironment
}) => {
  const [customerName, setCustomerName] = useState("");
  const [customerWebsite, setCustomerWebsite] = useState("");
  const [demoType, setDemoType] = useState<"opportunity" | "enablement">("opportunity");
  const [idpType, setIdpType] = useState<"customer-identity" | "workforce-identity" | "okta-customer-identity">("customer-identity");
  const [idpVariant, setIdpVariant] = useState("production");
  const [demoName, setDemoName] = useState("");
  const [label, setLabel] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setStatusMessage(null);

    try {
      const result = await provisionDemoEnvironment({
        demoType,
        idpType,
        idpVariant: idpVariant || undefined,
        demoName: demoName.trim() || undefined,
        label: label.trim() || customerName.trim() || undefined
      });

      // Log raw result so we can inspect the actual MCP response shape
      console.log("provisionDemoEnvironment result", result);

      const data: any = result.data ?? {};

      // Derive a stable demo identifier defensively from multiple possible fields
      const demoNameFromServer: string | undefined =
        data.demoName || data.name || data.id;

      const effectiveDemoName: string | undefined =
        demoNameFromServer ||
        demoName.trim() ||
        label.trim() ||
        customerName.trim() ||
        undefined;

      if (!effectiveDemoName) {
        throw new Error(
          "MCP server did not return a demo identifier (demoName/name/id), and no fallback could be derived."
        );
      }

      const env: DemoEnvironment = {
        id: data.id ?? effectiveDemoName,
        name: effectiveDemoName,
        label: data.label ?? (label.trim() || customerName.trim() || undefined),
        url: data.url,
        adminUrl: data.adminUrl,
        notes: result.message ?? data.notes,
        raw: data
      };

      setStatusMessage(
        result.message ??
          `Demo environment "${effectiveDemoName}" provisioned successfully.`
      );
      onEnvironmentCreated(env);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : "Failed to provision demo environment."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">Create a demo Okta environment</div>
          <div className="panel-subtitle">
            Configure the demo type and identity provider. The MCP server will
            provision a fresh environment for you.
          </div>
        </div>
        <div className="badge-soft">
          <span>Step 1 of 3</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-field">
          <label htmlFor="demoType">Demo type</label>
          <select
            id="demoType"
            className="input"
            value={demoType}
            onChange={(e) => setDemoType(e.target.value as "opportunity" | "enablement")}
          >
            <option value="opportunity">Opportunity</option>
            <option value="enablement">Enablement</option>
          </select>
          <small>Type/purpose of the demonstration.</small>
        </div>

        <div className="form-field">
          <label htmlFor="idpType">Identity provider type</label>
          <select
            id="idpType"
            className="input"
            value={idpType}
            onChange={(e) => setIdpType(e.target.value as "customer-identity" | "workforce-identity" | "okta-customer-identity")}
          >
            <option value="customer-identity">Customer Identity</option>
            <option value="workforce-identity">Workforce Identity</option>
            <option value="okta-customer-identity">Okta Customer Identity</option>
          </select>
          <small>Type of identity provider to create.</small>
        </div>

        <div className="form-field">
          <label htmlFor="idpVariant">IDP variant</label>
          <select
            id="idpVariant"
            className="input"
            value={idpVariant}
            onChange={(e) => setIdpVariant(e.target.value)}
          >
            <option value="production">Production</option>
            <option value="sandbox">Sandbox</option>
            <option value="staging">Staging</option>
          </select>
          <small>
            Variant for the identity provider. Most demos should use
            <code> production</code>.
          </small>
        </div>

        <div className="form-field">
          <label htmlFor="customerName">Customer name</label>
          <input
            id="customerName"
            className="input"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Acme Corp"
          />
          <small>Used for Storytime branding and environment naming.</small>
        </div>

        <div className="form-field">
          <label htmlFor="customerWebsite">Customer website</label>
          <input
            id="customerWebsite"
            className="input"
            value={customerWebsite}
            onChange={(e) => setCustomerWebsite(e.target.value)}
            placeholder="https://example.com"
          />
          <small>
            Optional but recommended. Helps the AI infer brand colors and logo.
          </small>
        </div>

        <div className="form-field">
          <label htmlFor="demoName">Demo name (optional)</label>
          <input
            id="demoName"
            className="input"
            value={demoName}
            onChange={(e) => setDemoName(e.target.value)}
            placeholder="my-demo-env"
          />
          <small>
            Custom name for the demo (must match pattern: lowercase letters, numbers, hyphens, 3-64 chars).
            If not provided, a name will be generated.
          </small>
        </div>

        <div className="form-field">
          <label htmlFor="label">Label (optional)</label>
          <input
            id="label"
            className="input"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="My Demo Environment"
          />
          <small>Human-readable label for the demo environment.</small>
        </div>
      </form>

      <div className="actions-row">
        <div className="status-row">
          {isSubmitting && (
            <span className="status-chip">
              <span className="status-dot" />
              Provisioning environment via MCP&hellip;
            </span>
          )}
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
        <button
          type="submit"
          className="button-primary"
          onClick={handleSubmit}
          disabled={isSubmitting}
        >
          {existingEnvironment ? "Reprovision environment" : "Create environment"}
        </button>
      </div>

      {existingEnvironment && (
        <div className="env-summary">
          <div className="env-summary-row">
            <span className="env-summary-label">Environment ID</span>
            <span className="env-summary-value">
              {existingEnvironment.id ?? "Not returned"}
            </span>
          </div>
          {existingEnvironment.url && (
            <div className="env-summary-row">
              <span className="env-summary-label">Org URL</span>
              <span className="env-summary-value">
                <a
                  href={existingEnvironment.url}
                  className="link"
                  target="_blank"
                  rel="noreferrer"
                >
                  {existingEnvironment.url}
                </a>
              </span>
            </div>
          )}
          {existingEnvironment.adminUrl && (
            <div className="env-summary-row">
              <span className="env-summary-label">Admin console</span>
              <span className="env-summary-value">
                <a
                  href={existingEnvironment.adminUrl}
                  className="link"
                  target="_blank"
                  rel="noreferrer"
                >
                  {existingEnvironment.adminUrl}
                </a>
              </span>
            </div>
          )}
          {existingEnvironment.notes && (
            <div className="env-summary-row">
              <span className="env-summary-label">Server notes</span>
              <span className="env-summary-value">
                {existingEnvironment.notes}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};


