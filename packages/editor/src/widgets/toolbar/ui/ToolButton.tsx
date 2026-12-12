import type { ComponentType, ReactNode } from "react";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useActiveToolId } from "@/entities/tool/ui/use-active-tool-id";
import { useLastToolId } from "@/entities/tool/ui/use-last-tool-id";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import type { ToolbarToolGroupItemEntry, ToolbarToolItemEntry } from "@/shared/config/feature-definition";
import { TOOL_GROUP_BY_ID, type ToolIcon } from "@/shared/config/tool-group";
import type { TextKey } from "@/shared/i18n/text-dictionary";
import { useText } from "@/shared/i18n/use-text";
import { resolveToolGroupState } from "../lib/resolve-tool-group-state";
import styles from "./Toolbar.module.scss";

interface ToolButtonViewProps {
  dataId: string;
  look: { labelKey: TextKey; descriptionKey: TextKey; Icon: ToolIcon; color: string; shortcutKey?: string };
  isActive: boolean;
  onToggle: () => void;
  /** The options bar content; null when the tool has nothing to set. */
  options: ReactNode;
}

function ToolButtonView({ dataId, look, isActive, onToggle, options }: ToolButtonViewProps) {
  const text = useText();
  const { labelKey, descriptionKey, Icon, color, shortcutKey } = look;

  return (
    <div className={styles.tool} data-tool={dataId}>
      <ToolbarButton
        label={text(labelKey)}
        icon={<Icon weight="duotone" />}
        accentColor={color}
        shortcut={shortcutKey}
        description={text(descriptionKey)}
        isPressed={isActive}
        onClick={onToggle}
      />
      {isActive && options !== null && (
        <div className={styles.toolOptions} role="toolbar" aria-label={text(labelKey)}>
          {options}
        </div>
      )}
    </div>
  );
}

function optionsOf(ToolOptions: ComponentType | undefined): ReactNode {
  return ToolOptions === undefined ? null : <ToolOptions />;
}

/** A tool feature: clicking it again goes back to Select. */
export function ToolButton({ item }: { item: ToolbarToolItemEntry }) {
  const isActive = useActiveToolId() === item.id;
  const { activateTool, deactivateTool } = useToolActions();

  return (
    <ToolButtonView
      dataId={item.id}
      look={item.tool}
      isActive={isActive}
      onToggle={() => (isActive ? deactivateTool() : activateTool(item.id))}
      options={optionsOf(item.tool.ToolOptions)}
    />
  );
}

/** One button over the modes of a tool group; its options bar starts with the mode switch. */
export function ToolGroupButton({ item }: { item: ToolbarToolGroupItemEntry }) {
  const { id: toolGroupId, modeList } = item;
  const activeToolId = useActiveToolId();
  const lastToolId = useLastToolId(toolGroupId);
  const { activateTool, deactivateTool } = useToolActions();
  const text = useText();
  const state = resolveToolGroupState(modeList, activeToolId, lastToolId);

  if (state === null) {
    return null;
  }

  const look = TOOL_GROUP_BY_ID[toolGroupId];
  const { currentMode, isActive } = state;
  const modeOptions = optionsOf(currentMode.ToolOptions);
  const options = modeList.length > 1
    ? (
        <>
          <SegmentedControl
            ariaLabel={text(look.modeLabelKey)}
            optionList={modeList.map((mode) => ({ id: mode.id, label: text(mode.labelKey) }))}
            selectedId={currentMode.id}
            onSelect={(toolId) => activateTool(toolId, toolGroupId)}
          />
          {modeOptions !== null && <span className={styles.divider} />}
          {modeOptions}
        </>
      )
    : modeOptions;

  return (
    <ToolButtonView
      dataId={toolGroupId}
      look={look}
      isActive={isActive}
      onToggle={() => (isActive ? deactivateTool() : activateTool(currentMode.id, toolGroupId))}
      options={options}
    />
  );
}
