import React, { useState } from "react";
import type { BrandingRequest, DemoEnvironment } from "../types";
// Note: Branding is typically handled through component attachment (e.g., Storytime branding components)
// This function is kept for backward compatibility but may need to be replaced with component-based branding
async function applyBrandingToStorytime(
  input: BrandingRequest & { environmentId?: string; demoName?: string }
): Promise<{ message?: string }> {
  // Placeholder - branding should be handled via component attachment
  // Users should attach Storytime branding components in step 2
  return {
    message: "Branding is typically handled through component attachment. Please attach Storytime branding components in step 2."
  };
}

interface BrandingStepProps {
  environment: DemoEnvironment | null;
}

export const BrandingStep: React.FC<BrandingStepProps> = ({ environment }) => {
  const [customerName, setCustomerName] = useState("");
  const [customerWebsite, setCustomerWebsite] = useState("");
  const [applyToStorytime, setApplyToStorytime] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleApplyBranding = async () => {
    if (!customerName.trim()) {
      setError("Customer name is required for branding.");
      return;
    }

    if (!environment?.name && !environment?.id) {
      setError("Demo environment is required. Please provision a demo in step 1.");
      return;
    }

    const payload: BrandingRequest & { environmentId?: string; demoName?: string } = {
      customerName: customerName.trim(),
      customerWebsite: customerWebsite.trim() || undefined,
      applyToStorytime,
      demoName: environment?.name || environment?.id,
      environmentId: environment?.id
    };

    setIsSubmitting(true);
    setError(null);
    setStatusMessage(null);

    try {
      const result = await applyBrandingToStorytime(payload);
      setStatusMessage(
        result.message ?? "Branding configuration noted. Consider attaching Storytime branding components in step 2 for full branding support."
      );
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to apply branding configuration."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const primaryInitial =
    customerName
      .split(" ")
      .filter(Boolean)
      .map((word) => word[0]?.toUpperCase())
      .slice(0, 2)
      .join("") || "OK";

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">Storytime branding configuration</div>
          <div className="panel-subtitle">
            Configure branding information. For full branding support, attach Storytime
            branding components in step 2 using the component search.
          </div>
        </div>
        <div className="badge-soft">
          <span>Step 3 of 3</span>
        </div>
      </div>

      <div className="branding-layout">
        <div>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="brandingName">Customer name</label>
              <input
                id="brandingName"
                className="input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Acme Corp"
              />
              <small>
                Used to generate branding and in any Storytime copy that the MCP
                server produces.
              </small>
            </div>

            <div className="form-field">
              <label htmlFor="brandingWebsite">Customer website</label>
              <input
                id="brandingWebsite"
                className="input"
                value={customerWebsite}
                onChange={(e) => setCustomerWebsite(e.target.value)}
                placeholder="https://example.com"
              />
              <small>
                Optional but highly recommended. The AI will inspect it for logos
                and color palette.
              </small>
            </div>
          </div>

          <div className="form-field" style={{ marginTop: 12 }}>
            <span>Options</span>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={applyToStorytime}
                onChange={(e) => setApplyToStorytime(e.target.checked)}
              />
              <span>
                Apply branding to Storytime demo app
                <br />
                <small className="muted">
                  If your environment includes Storytime, the MCP server will try
                  to align colors, logo, and basic theme.
                </small>
              </span>
            </label>
          </div>

          <div className="actions-row">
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

            <button
              type="button"
              className="button-primary"
              disabled={isSubmitting || !customerName.trim()}
              onClick={handleApplyBranding}
            >
              {isSubmitting ? "Applying…" : "Apply branding"}
            </button>
          </div>
        </div>

        <div className="branding-preview">
          <div className="branding-preview-header">
            <div className="branding-preview-logo">{primaryInitial}</div>
            <div>
              <div className="branding-preview-main">
                {customerName || "Customer Storytime demo"}
              </div>
              <div className="branding-preview-sub">
                {customerWebsite || "Storytime branded experience"}
              </div>
            </div>
          </div>

          <div className="branding-preview-chip-row">
            <span className="branding-preview-chip">
              🎨 Color palette from website
            </span>
            <span className="branding-preview-chip">🔗 Logo from homepage</span>
            <span className="branding-preview-chip">
              ⚙️ Storytime config updates
            </span>
          </div>

          <div className="branding-preview-footer">
            <span>Preview only</span>
            <span>
              Actual colors and logo come from the Demo Okta MCP Storytime tools.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};


