import { faultOf, type SafeFacts } from "@editor/engine-contract/fault";
import type { CauseFrame, EditorFailure, EditorFaultCode } from "../contract/failure";

/** Deeper than any chain the editor builds: guards against a cycle or a library's runaway chain. */
const MAX_CHAIN_LENGTH = 10;

function formatFacts(facts: SafeFacts): string {
  const pairList = Object.entries(facts).map(([key, value]) => `${key}=${String(value)}`);

  return pairList.length === 0 ? "" : ` (${pairList.join(", ")})`;
}

/** The errors from the one thrown down through its `cause`s. */
function causeListOf(error: unknown): unknown[] {
  const causeList: unknown[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current !== undefined && !seen.has(current) && causeList.length < MAX_CHAIN_LENGTH) {
    causeList.push(current);
    seen.add(current);
    current = current instanceof Error ? current.cause : undefined;
  }

  return causeList;
}

function toFrame(error: unknown): CauseFrame {
  const fault = faultOf(error);

  if (fault !== null) {
    return {
      origin: "ours",
      layer: fault.layer,
      code: fault.code,
      message: `${fault.code}${formatFacts(fault.facts)}`,
      facts: fault.facts,
    };
  }

  if (error instanceof Error) return { origin: "foreign", code: error.name, message: error.message };

  return { origin: "foreign", code: "non-error", message: String(error) };
}

/** The stack of `error` under a header of our own: V8 starts it with "<name>: <message>", Firefox and Safari do not. */
function restack(error: unknown, header: string): string {
  if (!(error instanceof Error) || error.stack === undefined) return header;

  const prefix = `${error.name}: ${error.message}`;
  const frames = error.stack.startsWith(prefix) ? error.stack.slice(prefix.length).replace(/^\n/, "") : error.stack;

  return frames.length === 0 ? header : `${header}\n${frames}`;
}

/**
 * One error per link, from the root up, so each `cause` points at a copy: an error of ours keeps its stack but
 * not its message, which is for developers and may quote the document.
 */
function toErrorChain(causeList: readonly unknown[], frameList: readonly CauseFrame[]): Error | undefined {
  let cause: Error | undefined;

  for (let index = causeList.length - 1; index >= 0; index -= 1) {
    const original = causeList[index];
    const frame = frameList[index];

    if (frame === undefined) continue;

    const name = original instanceof Error ? original.name : "Error";
    const link = new Error(frame.message, cause === undefined ? undefined : { cause });

    link.name = name;
    link.stack = restack(original, `${name}: ${frame.message}`);
    cause = link;
  }

  return cause;
}

// No error of ours to name it: the foreign root's own words are all there is, and foreign messages go as they are.
function unexpectedMessage(root: CauseFrame | undefined): string {
  if (root === undefined) return "unexpected";

  return root.message === "" ? `unexpected: ${root.code}` : `unexpected: ${root.code}: ${root.message}`;
}

export class EditorError extends Error {
  override name = "EditorError";
}

/** Builds the failure the host sees from whatever an editor call threw. `title` heads the top-level error. */
export function describeFailure(error: unknown, title?: string): EditorFailure {
  const causeList = causeListOf(error);
  const chain = causeList.map(toFrame);
  const ours = chain.filter((frame) => frame.origin === "ours");
  const root = ours.at(-1);
  const code = (root?.code ?? "unexpected") as EditorFaultCode;
  const facts = Object.assign({}, ...ours.map((frame) => frame.facts)) as SafeFacts;
  const message = root?.message ?? unexpectedMessage(chain.at(-1));
  const top = new EditorError(title === undefined ? message : `${title}: ${code}`, { cause: toErrorChain(causeList, chain) });

  // No frames of its own: the outermost link right under it has the same ones, and printing them twice only hides
  // where the chain goes on.
  top.stack = `${top.name}: ${top.message}`;

  return { code, message, facts, chain, error: top };
}
