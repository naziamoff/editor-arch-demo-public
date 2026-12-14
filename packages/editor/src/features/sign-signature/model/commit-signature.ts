import type { SignatureDrawing } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import type { PlacedBox } from "@/entities/signature/model/place-signature";
import type { SignatureSource } from "@/entities/signature/model/signature-result";
import { EVENTS, type EventTrack } from "../config/events";
import { insertSignatureChange } from "./signature-change";

/** A signature is placed this tall, in page units (points). */
export const SIGNATURE_HEIGHT = 44;

interface CommitSignatureDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

/** Puts the saved signature where the user clicked; the event says how it was made, never what it looks like. */
export async function commitSignature(
  { commitChange, track }: CommitSignatureDeps,
  { pageId, box, drawing }: { pageId: string; box: PlacedBox; drawing: SignatureDrawing },
  analytics: { pageIndex: number; source: SignatureSource },
) {
  await commitChange(insertSignatureChange, { pageId, signature: { ...box, role: "signature", drawing } });
  track(EVENTS.signSignature.committed, analytics);
}
