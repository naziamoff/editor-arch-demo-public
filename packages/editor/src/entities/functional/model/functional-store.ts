import { createStore } from "zustand/vanilla";
import { DEFAULT_FUNCTIONAL_ID } from "../config/functional-id";

/** A block of tools, by its id: `FunctionalDefinition.id`. */
export type FunctionalId = string;

export interface FunctionalState {
  activeFunctionalId: FunctionalId;
  /** Blocks opened in this session, the one the editor starts in included: a block's hint shows only the first time. */
  openedFunctionalIdList: FunctionalId[];
  /** The block whose first-time hint is showing, or null. */
  hintFunctionalId: FunctionalId | null;
  /** Makes the block active; the first visit to a block with a hint shows that hint. */
  switchFunctional(functionalId: FunctionalId, options: { hasHint: boolean }): void;
  dismissHint(): void;
}

export function createFunctionalStore() {
  return createStore<FunctionalState>()((set) => ({
    activeFunctionalId: DEFAULT_FUNCTIONAL_ID,
    openedFunctionalIdList: [DEFAULT_FUNCTIONAL_ID],
    hintFunctionalId: null,
    switchFunctional: (functionalId, { hasHint }) =>
      set((state) => {
        if (state.activeFunctionalId === functionalId) return state;

        const isFirstVisit = !state.openedFunctionalIdList.includes(functionalId);

        return {
          activeFunctionalId: functionalId,
          openedFunctionalIdList: isFirstVisit ? [...state.openedFunctionalIdList, functionalId] : state.openedFunctionalIdList,
          hintFunctionalId: isFirstVisit && hasHint ? functionalId : null,
        };
      }),
    dismissHint: () => set({ hintFunctionalId: null }),
  }));
}

export type FunctionalStore = ReturnType<typeof createFunctionalStore>;
