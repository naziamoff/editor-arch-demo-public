import { faultOf, type SafeFacts } from "@editor/engine-contract/fault";
import type { CauseFrame, EditorFaultCode } from "../contract/failure";

/** Deeper than any chain the editor builds: guards against a cycle or a library's runaway chain. */
const MAX_CHAIN_LENGTH = 10;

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
    return { origin: "ours", layer: fault.layer, code: fault.code, facts: fault.facts };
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
 * not its message, which is for developers and may quote the document; its code stands in for it.
 */
function toErrorChain(causeList: readonly unknown[], frameList: readonly CauseFrame[]): Error | undefined {
  let cause: Error | undefined;

  for (let index = causeList.length - 1; index >= 0; index -= 1) {
    const original = causeList[index];
    const frame = frameList[index];

    if (frame === undefined) continue;

    const name = original instanceof Error ? original.name : "Error";
    const message = frame.origin === "ours" ? frame.code : frame.message;
    const link = new Error(message, cause === undefined ? undefined : { cause });

    link.name = name;
    link.stack = restack(original, `${name}: ${message}`);
    cause = link;
  }

  return cause;
}

// No error of ours to name it: the foreign root's own words are all there is, and foreign messages go as they are.
function unexpectedMessage(root: CauseFrame | undefined): string {
  if (root === undefined || root.origin === "ours") return "unexpected";

  return root.message === "" ? `unexpected: ${root.code}` : `unexpected: ${root.code}: ${root.message}`;
}

/**
 * What every call the host makes (`exportDocument`, headless `split` and `merge`) rejects with, and the top error of
 * every `onError` report: the failure already read from the chain, so the host needs nothing of ours to read it.
 * Its `cause` is the chain itself, one link per error, for monitoring that shows linked exceptions.
 */
export class EditorError extends Error {
  override name = "EditorError";
  readonly code: EditorFaultCode;
  readonly facts: SafeFacts;
  readonly chain: CauseFrame[];

  constructor(
    message: string,
    { code, facts, chain }: { code: EditorFaultCode; facts: SafeFacts; chain: CauseFrame[] },
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.code = code;
    this.facts = facts;
    this.chain = chain;
  }
}

/**
 * Reads the failure the host sees from whatever an editor call threw: the root `code` (the deepest link of ours, or
 * `"unexpected"`), the facts of every link of ours (the inner one wins a clash) and the chain. `title` heads the
 * message: `"change.submit failed: font-unavailable"`.
 */
export function describeFailure(error: unknown, title?: string): EditorError {
  const causeList = causeListOf(error);
  const chain = causeList.map(toFrame);
  const ours = chain.filter((frame) => frame.origin === "ours");
  const root = ours.at(-1);
  const code = (root?.code ?? "unexpected") as EditorFaultCode;
  const facts = Object.assign({}, ...ours.map((frame) => frame.facts)) as SafeFacts;
  const top = new EditorError(
    title === undefined ? (root?.code ?? unexpectedMessage(chain.at(-1))) : `${title}: ${code}`,
    { code, facts, chain },
    { cause: toErrorChain(causeList, chain) },
  );

  // No frames of its own: the outermost link right under it has the same ones, and printing them twice only hides
  // where the chain goes on.
  top.stack = `${top.name}: ${top.message}`;

  return top;
}

/**
 * For the calls the host makes itself: they reject with an `EditorError`, never with what the layers below threw.
 * Not reported through `onError`: the host gets the failure from the call and reporting it too would send it twice.
 */
export function toEditorError(error: unknown): EditorError {
  return error instanceof EditorError ? error : describeFailure(error);
}
