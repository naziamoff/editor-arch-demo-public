import { createContext, useContext, type ReactNode } from "react";
import type { ReportError } from "./editor-operation";

const ReportErrorContext = createContext<ReportError | null>(null);

interface ErrorReportingProviderProps {
  /** This editor instance's sink: two editors on one page each report to their own host. */
  reportError: ReportError;
  children: ReactNode;
}

export function ErrorReportingProvider({ reportError, children }: ErrorReportingProviderProps) {
  return <ReportErrorContext.Provider value={reportError}>{children}</ReportErrorContext.Provider>;
}

export function useReportError(): ReportError {
  const reportError = useContext(ReportErrorContext);

  if (reportError === null) {
    throw new Error("ErrorReportingProvider is missing");
  }

  return reportError;
}
