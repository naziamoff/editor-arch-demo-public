import { Component, type ReactNode } from "react";
import type { ReportError } from "./editor-operation";
import { useReportError } from "./ErrorReportingProvider";

interface FeatureErrorBoundaryProps {
  featureId: string;
  /** Which of the feature's slots this is: `"PageLayer"`, `"ToolOptions"`… */
  slot: string;
  children: ReactNode;
}

interface BoundaryProps extends FeatureErrorBoundaryProps {
  reportError: ReportError;
}

class Boundary extends Component<BoundaryProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override componentDidCatch(error: unknown) {
    const { reportError, featureId, slot } = this.props;

    reportError(error, { operation: "feature.render", facts: { featureId, slot } });
  }

  override render() {
    return this.state.hasFailed ? null : this.props.children;
  }
}

/**
 * Wraps one slot of one feature: if it throws while rendering, the slot disappears and the failure is reported,
 * while the rest of the editor, other features included, keeps working.
 */
export function FeatureErrorBoundary(props: FeatureErrorBoundaryProps) {
  const reportError = useReportError();

  return <Boundary {...props} reportError={reportError} />;
}
