import { CursorIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useActiveToolId } from "@/entities/tool/ui/use-active-tool-id";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { useText } from "@/shared/i18n/use-text";
import { toolbarTexts } from "../config/texts";

const SELECT_COLOR = "#774FFF";

export function SelectToolButton({ label }: { label: string }) {
  const isActive = useActiveToolId() === null;
  const { deactivateTool } = useToolActions();
  const text = useText(toolbarTexts);

  return (
    <ToolbarButton
      label={label}
      icon={<CursorIcon weight="duotone" />}
      accentColor={SELECT_COLOR}
      shortcut="V"
      description={text("toolbar.selectDescription")}
      isPressed={isActive}
      onClick={deactivateTool}
    />
  );
}
