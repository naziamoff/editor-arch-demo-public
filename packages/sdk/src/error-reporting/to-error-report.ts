import { engineFailureOf, type EngineFailure } from "@editor/engine-contract/engine-failure";
import {
  editorErrorCatalog,
  type ErrorContext,
  type ErrorOccurrence,
} from "@editor/editor/shared/error-reporting/editor-error";
import type { EditorErrorReport } from "../contract/editor";

/** The error the host receives as `cause`: the original stack, our message. */
export class EditorError extends Error {
  override name = "EditorError";

  constructor(
    readonly code: EditorErrorReport["code"],
    message: string,
  ) {
    super(message);
  }
}

/**
 * Drops the original message from the stack and keeps its frames. Engine messages can quote the document
 * (a text edit that failed names the text it looked for), and the host sends the report to its monitoring.
 */
function redactStack(cause: Error, header: string): string | undefined {
  if (cause.stack === undefined) return undefined;

  // V8 starts the stack with "<name>: <message>"; Firefox and Safari list only frames.
  const prefix = `${cause.name}: ${cause.message}`;
  const frames = cause.stack.startsWith(prefix) ? cause.stack.slice(prefix.length).replace(/^\n/, "") : cause.stack;

  return frames.length === 0 ? header : `${header}\n${frames}`;
}

/** The engine's own fields that may leave the editor: names of a font and of writing systems, never text. */
function failureContext({ font, scripts }: EngineFailure): ErrorContext {
  return {
    ...(font === undefined ? {} : { font }),
    ...(scripts === undefined || scripts.length === 0 ? {} : { scripts: scripts.join(",") }),
  };
}

export function toErrorReport(occurrence: ErrorOccurrence): EditorErrorReport {
  const { severity, description } = editorErrorCatalog[occurrence.code];
  const failure = engineFailureOf(occurrence.cause);
  const message = failure === null ? description : `${description}: ${failure.reason}`;
  const error = new EditorError(occurrence.code, message);

  if (occurrence.cause instanceof Error) {
    error.stack = redactStack(occurrence.cause, `${error.name}: ${message}`);
  }

  return {
    code: occurrence.code,
    severity,
    ...(failure === null ? {} : { reason: failure.reason }),
    message,
    context: { ...occurrence.context, ...(failure === null ? {} : failureContext(failure)) },
    cause: error,
  };
}
