import type { SignatureDrawing } from "@editor/document/model/primitive";
import type { SubmitChange } from "@/entities/document/model/submit-change";
import type { PlacedBox } from "@/entities/signature/model/place-signature";
import type { SignatureSource } from "@/entities/signature/model/signature-result";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { insertSignatureChange } from "./signature-change";

/** A signature is placed this tall, in page units (points). */
export const SIGNATURE_HEIGHT = 44;

interface CommitSignatureDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** Puts the saved signature where the user clicked; the event says how it was made, never what it looks like. */
export async function commitSignature<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitSignatureDeps<TDone>,
  { pageId, box, drawing }: { pageId: string; box: PlacedBox; drawing: SignatureDrawing },
  eventFields: { pageIndex: number; source: SignatureSource },
): Promise<TDone> {
  const done = await submitChange(insertSignatureChange, { pageId, signature: { ...box, role: "signature", drawing } });
  notifyHostAboutEvent(EDITOR_EVENTS.signSignature.committed, eventFields);

  return done;
}
