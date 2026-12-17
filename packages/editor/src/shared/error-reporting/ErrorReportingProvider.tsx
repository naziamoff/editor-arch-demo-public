import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { ReportError, ReportWarning } from "./editor-operation";

interface ErrorReporting {
  reportError: ReportError;
  reportWarning: ReportWarning;
}

const ErrorReportingContext = createContext<ErrorReporting | null>(null);

interface ErrorReportingProviderProps extends ErrorReporting {
  /** This editor instance's sinks: two editors on one page each report to their own host. */
  children: ReactNode;
}

export function ErrorReportingProvider({ reportError, reportWarning, children }: ErrorReportingProviderProps) {
  const value = useMemo(() => ({ reportError, reportWarning }), [reportError, reportWarning]);

  return <ErrorReportingContext.Provider value={value}>{children}</ErrorReportingContext.Provider>;
}

function useErrorReporting(): ErrorReporting {
  const errorReporting = useContext(ErrorReportingContext);

  if (errorReporting === null) {
    throw new Error("ErrorReportingProvider is missing");
  }

  return errorReporting;
}

export function useReportError(): ReportError {
  return useErrorReporting().reportError;
}

export function useReportWarning(): ReportWarning {
  return useErrorReporting().reportWarning;
}
