import { createStore } from "zustand/vanilla";
import type { FormFieldKind } from "@editor/document/model/primitive";

export interface AddFieldsState {
  /** The kind whose card was clicked: the next click on a page puts a field of it there. */
  armedKind: FormFieldKind | null;
  arm(kind: FormFieldKind): void;
  disarm(): void;
}

export function createAddFieldsStore() {
  return createStore<AddFieldsState>()((set) => ({
    armedKind: null,
    arm: (armedKind) => set({ armedKind }),
    disarm: () => set({ armedKind: null }),
  }));
}

export type AddFieldsStore = ReturnType<typeof createAddFieldsStore>;
