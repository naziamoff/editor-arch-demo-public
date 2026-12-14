import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { useActiveFunctionalId } from "@/entities/functional/ui/use-active-functional-id";
import type { FunctionalEntry } from "@/shared/config/navigation";
import { useText } from "@/shared/i18n/use-text";
import { useSwitchFunctional } from "./use-switch-functional";

interface FunctionalSwitchProps {
  functionalList: readonly FunctionalEntry[];
}

/** The rail's compact form for a narrow editor: the blocks as one segmented control before the tools. */
export function FunctionalSwitch({ functionalList }: FunctionalSwitchProps) {
  const activeFunctionalId = useActiveFunctionalId();
  const switchFunctional = useSwitchFunctional();
  const text = useText();

  if (functionalList.length < 2) {
    return null;
  }

  return (
    <SegmentedControl
      ariaLabel={text("functional.switchLabel")}
      optionList={functionalList.map(({ functional }) => ({ id: functional.id, label: text(functional.labelKey) }))}
      selectedId={activeFunctionalId}
      onSelect={(selectedId) => {
        const selected = functionalList.find((entry) => entry.functional.id === selectedId);

        if (selected !== undefined) switchFunctional(selected.functional);
      }}
    />
  );
}
