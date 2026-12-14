import { createStore } from "zustand/vanilla";
import type { SignatureResult } from "@/entities/signature/model/signature-result";

export interface SavedInitialsState {
  /** The initials made in the dialog, kept for the rest of the session apart from the signature. */
  saved: SignatureResult | null;
  isDialogOpen: boolean;
  /** A click puts the initials on every page instead of only the clicked one. */
  isAllPages: boolean;
  save(result: SignatureResult): void;
  openDialog(): void;
  closeDialog(): void;
  setAllPages(isAllPages: boolean): void;
}

export function createSavedInitialsStore() {
  return createStore<SavedInitialsState>()((set) => ({
    saved: null,
    isDialogOpen: false,
    isAllPages: false,
    save: (saved) => set({ saved, isDialogOpen: false }),
    openDialog: () => set({ isDialogOpen: true }),
    closeDialog: () => set({ isDialogOpen: false }),
    setAllPages: (isAllPages) => set({ isAllPages }),
  }));
}

export type SavedInitialsStore = ReturnType<typeof createSavedInitialsStore>;
