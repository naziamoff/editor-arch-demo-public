import { useFunctionalStore } from "./FunctionalStoreProvider";

export function useFunctionalActions() {
  const { switchFunctional, dismissHint } = useFunctionalStore().getState();

  return { switchFunctional, dismissHint };
}
