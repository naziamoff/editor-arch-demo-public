import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useViewportActions } from "@/entities/viewport/ui/use-viewport-actions";
import { useText } from "@/shared/i18n/use-text";
import { zoomTexts } from "../config/texts";

export function ZoomControls() {
  const scale = useScale();
  const { zoomIn, zoomOut, resetZoom } = useViewportActions();
  const text = useText(zoomTexts);

  return (
    <>
      <ToolbarButton ariaLabel={text("zoom.out")} icon={<MinusIcon />} onClick={zoomOut} />
      <ToolbarButton label={`${Math.round(scale * 100)}%`} ariaLabel={text("zoom.reset")} onClick={resetZoom} />
      <ToolbarButton ariaLabel={text("zoom.in")} icon={<PlusIcon />} onClick={zoomIn} />
    </>
  );
}
