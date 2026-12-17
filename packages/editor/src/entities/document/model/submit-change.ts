import type { ChangeKind } from "@editor/document/model/change-kind";

/**
 * Submits a change to the document session; rejects when the core refuses it.
 * Feature models take it as a parameter, so they can send an event only after the change was accepted.
 */
export type SubmitChange = <TPayload>(kind: ChangeKind<TPayload>, payload: TPayload) => Promise<void>;
