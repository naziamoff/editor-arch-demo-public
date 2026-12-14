import { createStore } from "zustand/vanilla";
import type { SignatureResult } from "@/entities/signature/model/signature-result";

export interface SavedSignatureState {
  /** The signature made in the dialog, kept for the rest of the session. */
  saved: SignatureResult | null;
  isDialogOpen: boolean;
  save(result: SignatureResult): void;
  openDialog(): void;
  closeDialog(): void;
}

export function createSavedSignatureStore() {
  return createStore<SavedSignatureState>()((set) => ({
    saved: null,
    isDialogOpen: false,
    save: (saved) => set({ saved, isDialogOpen: false }),
    openDialog: () => set({ isDialogOpen: true }),
    closeDialog: () => set({ isDialogOpen: false }),
  }));
}

export type SavedSignatureStore = ReturnType<typeof createSavedSignatureStore>;
