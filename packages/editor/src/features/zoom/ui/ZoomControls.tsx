import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useViewportActions } from "@/entities/viewport/ui/use-viewport-actions";
import { useTranslations } from "@/shared/i18n/use-translations";

export function ZoomControls() {
  const scale = useScale();
  const { zoomIn, zoomOut, resetZoom } = useViewportActions();
  const t = useTranslations("zoom");

  return (
    <>
      <ToolbarButton ariaLabel={t("out")} icon={<MinusIcon />} onClick={zoomOut} />
      <ToolbarButton label={`${Math.round(scale * 100)}%`} ariaLabel={t("reset")} onClick={resetZoom} />
      <ToolbarButton ariaLabel={t("in")} icon={<PlusIcon />} onClick={zoomIn} />
    </>
  );
}
