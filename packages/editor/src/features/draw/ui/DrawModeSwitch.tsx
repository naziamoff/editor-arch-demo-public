import { EraserIcon, HighlighterIcon, PaintBrushIcon, PenIcon } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { useText } from "@/shared/i18n/use-text";
import { DRAW_MODE_LIST, type DrawMode } from "../config/draw-config";
import { drawTexts } from "../config/texts";
import styles from "./DrawOptions.module.scss";

const ICON_BY_MODE = { pen: PenIcon, marker: PaintBrushIcon, highlighter: HighlighterIcon, eraser: EraserIcon };

interface DrawModeSwitchProps {
  mode: DrawMode;
  /** Tints the brushes' tips, so the switch shows what the next stroke will look like. */
  color: string;
  onChange: (mode: DrawMode) => void;
}

export function DrawModeSwitch({ mode, color, onChange }: DrawModeSwitchProps) {
  const text = useText(drawTexts);

  return (
    <div className={styles.modeSwitch} style={{ "--editor-brush-color": color } as CSSProperties}>
      <SegmentedControl
        ariaLabel={text("draw.brushLabel")}
        optionList={DRAW_MODE_LIST.map((candidate) => {
          const Icon = ICON_BY_MODE[candidate];

          return {
            id: candidate,
            label: text(`draw.${candidate}`),
            icon: <Icon weight={candidate === "eraser" ? "regular" : "duotone"} />,
          };
        })}
        selectedId={mode}
        onSelect={(selected) => onChange(selected as DrawMode)}
      />
    </div>
  );
}
