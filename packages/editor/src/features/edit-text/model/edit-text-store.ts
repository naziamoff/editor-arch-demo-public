import { createStore } from "zustand/vanilla";
import type { ObjectBounds, ObjectId, PageId, Point } from "@editor/document/model/primitive";

export interface EditTextTarget {
  pageId: PageId;
  objectId: ObjectId;
  position: Point;
  fontSize: number;
  /** Degrees clockwise about `position`, as the file sets the text. */
  rotation: number;
  /** Box of the text as it is painted on the canvas, covered while editing. */
  originalBounds: ObjectBounds | null;
}

export interface EditTextState {
  target: EditTextTarget | null;
  initialText: string;
  draftText: string;
  startEditing(target: EditTextTarget, initialText: string): void;
  updateText(text: string): void;
  stopEditing(): void;
}

export function createEditTextStore() {
  return createStore<EditTextState>()((set) => ({
    target: null,
    initialText: "",
    draftText: "",
    startEditing: (target, initialText) => set({ target, initialText, draftText: initialText }),
    updateText: (draftText) => set({ draftText }),
    stopEditing: () => set({ target: null, initialText: "", draftText: "" }),
  }));
}

export type EditTextStore = ReturnType<typeof createEditTextStore>;
