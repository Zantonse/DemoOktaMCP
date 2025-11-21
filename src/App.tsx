import React, { useState } from "react";
import { StepIndicator } from "./components/StepIndicator";
import { EnvironmentForm } from "./components/EnvironmentForm";
import { ComponentChecklist } from "./components/ComponentChecklist";
import { BrandingStep } from "./components/BrandingStep";
import type { DemoEnvironment } from "./types";
import { listAvailableComponents } from "./mcpClient";

const App: React.FC = () => {
  const [step, setStep] = useState(1);
  const [environment, setEnvironment] = useState<DemoEnvironment | null>(null);
  const [componentsAttached, setComponentsAttached] = useState(0);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authHint, setAuthHint] = useState<string | null>(null);

  const goToNextStep = () => {
    setStep((current) => Math.min(3, current + 1));
  };

  const goToPreviousStep = () => {
    setStep((current) => Math.max(1, current - 1));
  };

  // Pre-emptive MCP authentication helper
  const handleAuthenticateMcp = async () => {
    setIsAuthenticating(true);
    setAuthHint(null);
    try {
      // Use a lightweight call that will return the AUTHENTICATION REQUIRED message
      const result = await listAvailableComponents();
      const msg = result.message ?? "";
      const urlMatch = msg.match(/https?:\/\/\S+/);

      if (urlMatch) {
        window.open(urlMatch[0], "_blank", "noopener,noreferrer");
        setAuthHint(
          "MCP authentication opened in a new tab. After logging in, retry provisioning or listing components."
        );
      } else if (msg.toLowerCase().includes("authentication required")) {
        setAuthHint(msg);
      } else {
        setAuthHint("MCP appears to be already authenticated.");
      }
    } catch (err) {
      setAuthHint(
        err instanceof Error
          ? err.message
          : "Failed to contact MCP server for authentication."
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-title">
          <div className="app-title-icon">O</div>
          <div className="app-title-text">
            <h1>Demo Okta MCP Orchestrator</h1>
            <span>Spin up demo environments, attach components, and brand Storytime.</span>
          </div>
        </div>
        <div className="app-badge">
          <span>Powered by MCP</span>
          <button
            type="button"
            className="button-ghost"
            style={{ marginLeft: 8 }}
            onClick={handleAuthenticateMcp}
            disabled={isAuthenticating}
          >
            {isAuthenticating ? "Checking auth…" : "Authenticate MCP"}
          </button>
        </div>
      </header>

      {authHint && (
        <div
          className="muted"
          style={{
            textAlign: "right",
            fontSize: "0.8rem",
            padding: "4px 16px",
            backgroundColor: "rgba(15, 23, 42, 0.5)"
          }}
        >
          {authHint}
        </div>
      )}

      <main className="app-content">
        <StepIndicator
          currentStep={step}
          environment={environment}
          componentsAttached={componentsAttached}
        />

        {step === 1 && (
          <>
            <EnvironmentForm
              existingEnvironment={environment}
              onEnvironmentCreated={(env) => {
                setEnvironment(env);
                // Automatically advance to next step on successful provisioning
                setTimeout(() => goToNextStep(), 500);
              }}
            />
            <div className="actions-row">
              <span className="muted">
                {environment
                  ? "Environment provisioned! Continue to attach components."
                  : "Once your environment is ready, continue to attach the right components."}
              </span>
              <button
                type="button"
                className="button-secondary"
                onClick={goToNextStep}
                disabled={!environment}
              >
                Next: Attach components
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <ComponentChecklist
              environment={environment}
              onComponentsAttached={(count) => setComponentsAttached(count)}
            />
            <div className="actions-row">
              <button
                type="button"
                className="button-ghost"
                onClick={goToPreviousStep}
              >
                Back to environment
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={goToNextStep}
              >
                Next: Branding (optional)
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <BrandingStep environment={environment} />
            <div className="actions-row">
              <button
                type="button"
                className="button-ghost"
                onClick={goToPreviousStep}
              >
                Back to components
              </button>
              <span className="muted">
                Tip: You can revisit any step without losing context; environment details
                stay in memory for this browser tab.
              </span>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default App;


