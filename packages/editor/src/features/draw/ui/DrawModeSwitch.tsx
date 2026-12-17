import { EraserIcon, HighlighterIcon, PaintBrushIcon, PenIcon } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import type { MessageKey } from "@/shared/i18n/messages";
import { useTranslations } from "@/shared/i18n/use-translations";
import { DRAW_MODE_LIST, type DrawMode } from "../config/draw-config";
import styles from "./DrawOptions.module.scss";

const ICON_BY_MODE = { pen: PenIcon, marker: PaintBrushIcon, highlighter: HighlighterIcon, eraser: EraserIcon };
const LABEL_KEY_BY_MODE: Record<DrawMode, MessageKey<"draw">> = {
  pen: "pen",
  marker: "marker",
  highlighter: "highlighter",
  eraser: "eraser",
};

interface DrawModeSwitchProps {
  mode: DrawMode;
  /** Tints the brushes' tips, so the switch shows what the next stroke will look like. */
  color: string;
  onChange: (mode: DrawMode) => void;
}

export function DrawModeSwitch({ mode, color, onChange }: DrawModeSwitchProps) {
  const t = useTranslations("draw");

  return (
    <div className={styles.modeSwitch} style={{ "--editor-brush-color": color } as CSSProperties}>
      <SegmentedControl
        ariaLabel={t("brushLabel")}
        optionList={DRAW_MODE_LIST.map((candidate) => {
          const Icon = ICON_BY_MODE[candidate];

          return {
            id: candidate,
            label: t(LABEL_KEY_BY_MODE[candidate]),
            icon: <Icon weight={candidate === "eraser" ? "regular" : "duotone"} />,
          };
        })}
        selectedId={mode}
        onSelect={(selected) => onChange(selected as DrawMode)}
      />
    </div>
  );
}
