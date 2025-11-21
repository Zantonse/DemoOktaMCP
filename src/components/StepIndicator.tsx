import React from "react";
import type { DemoEnvironment } from "../types";

interface StepIndicatorProps {
  currentStep: number;
  environment?: DemoEnvironment | null;
  componentsAttached?: number;
}

const steps = [
  {
    id: 1,
    label: "Create environment",
    sub: "Provision a fresh demo tenant"
  },
  {
    id: 2,
    label: "Attach components",
    sub: "Choose what you want to demo"
  },
  {
    id: 3,
    label: "Branding (optional)",
    sub: "Tailor Storytime to your customer"
  }
];

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStep,
  environment,
  componentsAttached
}) => {
  const getStepStatus = (stepId: number) => {
    if (stepId < currentStep) {
      return "completed";
    }
    if (stepId === currentStep) {
      return "active";
    }
    return "pending";
  };

  const getStepSubtitle = (stepId: number) => {
    const baseSub = steps.find((s) => s.id === stepId)?.sub ?? "";
    if (stepId === 1 && environment?.name) {
      return `✓ ${environment.name}`;
    }
    if (stepId === 2 && componentsAttached !== undefined && componentsAttached > 0) {
      return `✓ ${componentsAttached} attached`;
    }
    return baseSub;
  };

  return (
    <div className="step-indicator">
      {steps.map((step) => {
        const status = getStepStatus(step.id);
        const isActive = status === "active";
        const isCompleted = status === "completed";
        const className = [
          "step-pill",
          isActive ? "active" : "",
          isCompleted ? "completed" : ""
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div key={step.id} className={className}>
            <span className="step-index">
              {isCompleted ? "✓" : step.id}
            </span>
            <div>
              <div className="step-label-main">{step.label}</div>
              <div className="step-label-sub">{getStepSubtitle(step.id)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};


