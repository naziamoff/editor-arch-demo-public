import { CursorIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useActiveToolId } from "@/entities/tool/ui/use-active-tool-id";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { useTranslations } from "@/shared/i18n/use-translations";

export function SelectToolButton({ label }: { label: string }) {
  const isActive = useActiveToolId() === null;
  const { deactivateTool } = useToolActions();
  const t = useTranslations("toolbar");

  return (
    <ToolbarButton
      label={label}
      icon={<CursorIcon weight="duotone" />}
      tint={1}
      shortcut="V"
      description={t("selectDescription")}
      isPressed={isActive}
      onClick={deactivateTool}
    />
  );
}
