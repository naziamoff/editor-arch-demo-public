import type { ChangeKind } from "@editor/document/model/change-kind";

declare const paintedBrand: unique symbol;

/**
 * Every page whose content a change changed shows it on its canvas, or the wait for that hit its limit.
 * Only `useSubmitChangeAndWaitForPaint` resolves with it, so code that holds a preview until then asks for it by type.
 */
export type Painted = { readonly [paintedBrand]: true };

/**
 * Submits a change to the document session; rejects when the core refuses it. Resolves with `TDone`: nothing from
 * `useSubmitChange`, `Painted` from `useSubmitChangeAndWaitForPaint`.
 * Feature models take it as a parameter, so they can send an event only after the change was accepted, and hand
 * `TDone` back to their caller.
 */
export type SubmitChange<TDone = void> = <TPayload>(kind: ChangeKind<TPayload>, payload: TPayload) => Promise<TDone>;
