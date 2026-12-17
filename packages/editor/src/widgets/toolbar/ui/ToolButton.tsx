import type { ComponentType, ReactNode } from "react";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useActiveToolId } from "@/entities/tool/ui/use-active-tool-id";
import { useLastToolId } from "@/entities/tool/ui/use-last-tool-id";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import type { ToolEntry, ToolGroupEntry } from "@/shared/config/navigation";
import type { ToolLook } from "@/shared/config/tool-look";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import { useTranslations } from "@/shared/i18n/use-translations";
import { resolveToolGroupState } from "../lib/resolve-tool-group-state";
import styles from "./Toolbar.module.scss";

interface ToolButtonViewProps {
  dataId: string;
  look: ToolLook;
  isActive: boolean;
  onToggle: () => void;
  /** The options bar content; null when the tool has nothing to set. */
  options: ReactNode;
}

function ToolButtonView({ dataId, look, isActive, onToggle, options }: ToolButtonViewProps) {
  const t = useTranslations();
  const { labelKey, descriptionKey, Icon, tint, shortcutKey } = look;

  return (
    <div className={styles.tool} data-tool={dataId}>
      <ToolbarButton
        label={t(labelKey)}
        icon={<Icon weight="duotone" />}
        tint={tint}
        shortcut={shortcutKey}
        description={t(descriptionKey)}
        isPressed={isActive}
        onClick={onToggle}
      />
      {isActive && options !== null && (
        <div className={styles.toolOptions} role="toolbar" aria-label={t(labelKey)}>
          {options}
        </div>
      )}
    </div>
  );
}

function optionsOf(featureId: string, ToolOptions: ComponentType | undefined): ReactNode {
  return ToolOptions === undefined ? null : (
    <FeatureErrorBoundary featureId={featureId} slot="ToolOptions">
      <ToolOptions />
    </FeatureErrorBoundary>
  );
}

/** A tool feature: clicking it again goes back to Select. */
export function ToolButton({ entry }: { entry: ToolEntry }) {
  const { feature, look } = entry;
  const isActive = useActiveToolId() === feature.id;
  const { activateTool, deactivateTool } = useToolActions();

  return (
    <ToolButtonView
      dataId={feature.id}
      look={look}
      isActive={isActive}
      onToggle={() => (isActive ? deactivateTool() : activateTool(feature.id))}
      options={optionsOf(feature.id, feature.tool.ToolOptions)}
    />
  );
}

/** One button over the modes of a tool group; its options bar starts with the mode switch. */
export function ToolGroupButton({ entry }: { entry: ToolGroupEntry }) {
  const { id: toolGroupId, look, modeList } = entry;
  const activeToolId = useActiveToolId();
  const lastToolId = useLastToolId(toolGroupId);
  const { activateTool, deactivateTool } = useToolActions();
  const t = useTranslations();
  const state = resolveToolGroupState(modeList, activeToolId, lastToolId);

  if (state === null) {
    return null;
  }

  const { currentMode, isActive } = state;
  const currentToolId = currentMode.feature.id;
  const modeOptions = optionsOf(currentMode.feature.id, currentMode.feature.tool.ToolOptions);
  const options = modeList.length > 1
    ? (
        <>
          <SegmentedControl
            ariaLabel={t(look.modeLabelKey)}
            optionList={modeList.map((mode) => ({ id: mode.feature.id, label: t(mode.labelKey) }))}
            selectedId={currentToolId}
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
      onToggle={() => (isActive ? deactivateTool() : activateTool(currentToolId, toolGroupId))}
      options={options}
    />
  );
}
