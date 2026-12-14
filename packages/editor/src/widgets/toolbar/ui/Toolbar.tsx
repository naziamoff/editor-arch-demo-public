import type { ReactNode } from "react";
import { ToolbarDivider, ToolbarGroup } from "@editor/ui-kit/ToolbarGroup";
import { useActiveFunctionalId } from "@/entities/functional/ui/use-active-functional-id";
import { useFunctionalHint } from "@/entities/functional/ui/use-functional-hint";
import type { FunctionalEntry, NavigationToolEntry } from "@/shared/config/navigation";
import { useText } from "@/shared/i18n/use-text";
import { toolbarTexts } from "../config/texts";
import { FunctionalHint } from "./FunctionalHint";
import { SelectToolButton } from "./SelectToolButton";
import { ToolButton, ToolGroupButton } from "./ToolButton";
import { useToolSwap } from "./use-tool-swap";
import styles from "./Toolbar.module.scss";

interface ToolbarProps {
  /** The surface's blocks of tools, already without what the host turned off; the toolbar shows the active one's. */
  functionalList: readonly FunctionalEntry[];
  ariaLabel: string;
  /** Controls before Select in the same capsule, behind a divider: the narrow surface puts history there. */
  start?: ReactNode;
}

function toolKeyOf(tool: NavigationToolEntry): string {
  return tool.kind === "tool" ? tool.feature.id : tool.id;
}

function ToolItem({ tool }: { tool: NavigationToolEntry }) {
  return tool.kind === "tool" ? <ToolButton entry={tool} /> : <ToolGroupButton entry={tool} />;
}

/**
 * The tools capsule: Select, which is no feature but the editor with no tool active, then the tools of the active
 * block. A tool gets an options bar under the capsule while active; a switch of block swaps the tools in place
 * (`useToolSwap`).
 */
export function Toolbar({ functionalList, ariaLabel, start }: ToolbarProps) {
  const text = useText(toolbarTexts);
  const activeFunctionalId = useActiveFunctionalId();
  const hintFunctionalId = useFunctionalHint();
  const { shownValue: shownFunctionalId, phase, capsuleRef } = useToolSwap(activeFunctionalId);
  const shown = functionalList.find((entry) => entry.functional.id === shownFunctionalId) ?? functionalList[0];
  const hint = functionalList.find((entry) => entry.functional.id === hintFunctionalId)?.functional;

  if (shown === undefined && start === undefined) {
    return null;
  }

  return (
    <div className={styles.anchor}>
      <ToolbarGroup ref={capsuleRef} ariaLabel={ariaLabel} className={styles.capsule}>
        {start}
        {start !== undefined && shown !== undefined && <ToolbarDivider />}
        {shown !== undefined && (
          <>
            <SelectToolButton label={text("toolbar.select")} />
            {shown.toolList.map((tool) => (
              <span key={toolKeyOf(tool)} className={styles.swapItem} data-swap={phase}>
                <ToolItem tool={tool} />
              </span>
            ))}
          </>
        )}
      </ToolbarGroup>
      {phase === "idle" && hint !== undefined && hint.id === shown?.functional.id && <FunctionalHint functional={hint} />}
    </div>
  );
}
