import { createStore } from "zustand/vanilla";
import type { ObjectId } from "@editor/document/model/primitive";
import type { SignatureResult } from "@/entities/signature/model/signature-result";
import type { PlacedField } from "./fill-stops";

export interface FillState {
  /** The field the reader is at: the bar names its stop, the page marks it. */
  currentFieldId: ObjectId | null;
  /** A field to put the caret in once it is drawn; the count makes a request for the same field a new one. */
  focusRequest: { fieldId: ObjectId; count: number } | null;
  /** Finish found required fields still empty: how many. */
  requiredLeftCount: number | null;
  /** The signature made while filling in, for the next signature field; kept for the session. */
  savedSignature: SignatureResult | null;
  /** The signature field waiting for the dialog's signature. */
  signingField: PlacedField | null;
  goTo(fieldId: ObjectId): void;
  setCurrent(fieldId: ObjectId): void;
  setRequiredLeftCount(count: number | null): void;
  startSigning(field: PlacedField): void;
  finishSigning(saved: SignatureResult | null): void;
}

export function createFillStore() {
  return createStore<FillState>()((set) => ({
    currentFieldId: null,
    focusRequest: null,
    requiredLeftCount: null,
    savedSignature: null,
    signingField: null,
    goTo: (fieldId) => set((state) => ({ currentFieldId: fieldId, focusRequest: { fieldId, count: (state.focusRequest?.count ?? 0) + 1 } })),
    setCurrent: (currentFieldId) => set({ currentFieldId }),
    setRequiredLeftCount: (requiredLeftCount) => set({ requiredLeftCount }),
    startSigning: (signingField) => set({ signingField }),
    finishSigning: (saved) => set((state) => ({ signingField: null, savedSignature: saved ?? state.savedSignature })),
  }));
}

export type FillStore = ReturnType<typeof createFillStore>;
