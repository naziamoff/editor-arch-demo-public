import { createStore } from "zustand/vanilla";
import type { FormFieldKind } from "@editor/document/model/primitive";
import type { FieldClip } from "./field-clip";

export interface AddFieldsState {
  /** The kind whose card was clicked: the next click on a page puts a field of it there. */
  armedKind: FormFieldKind | null;
  arm(kind: FormFieldKind): void;
  disarm(): void;
  /** The field last copied or cut, for Paste. Only this editor's clipboard events carry its id. */
  clip: FieldClip | null;
  keepClip(clip: FieldClip): void;
}

export function createAddFieldsStore() {
  return createStore<AddFieldsState>()((set) => ({
    armedKind: null,
    arm: (armedKind) => set({ armedKind }),
    disarm: () => set({ armedKind: null }),
    clip: null,
    keepClip: (clip) => set({ clip }),
  }));
}

export type AddFieldsStore = ReturnType<typeof createAddFieldsStore>;
