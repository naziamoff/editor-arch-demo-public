import type { ShapeKind, ShapePatch, ShapeStyle } from "@editor/document/model/primitive";
import { isClosedShape } from "@editor/geometry/shape-path";
import { ColorField } from "@editor/ui-kit/ColorField";
import { CornerRadiusIcon, StrokeWidthIcon } from "@editor/ui-kit/FieldIcons";
import { NumberField } from "@editor/ui-kit/NumberField";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import type { MessageKey } from "@/shared/i18n/messages";
import { useTranslations } from "@/shared/i18n/use-translations";
import { useColorPickerText } from "@/shared/ui/use-color-picker-text";
import {
  CORNER_RADIUS_PRESET_LIST,
  CORNER_RADIUS_RANGE,
  STROKE_WIDTH_PRESET_LIST,
  STROKE_WIDTH_RANGE,
} from "../config/shape-config";
import { ShapeKindIcon } from "./ShapeKindIcon";

const KIND_LABEL_KEY: Record<ShapeKind, MessageKey<"shapes">> = {
  rect: "rect",
  ellipse: "ellipse",
  line: "line",
  arrow: "arrow",
};

interface ShapeKindSwitchProps {
  kindList: ShapeKind[];
  shapeKind: ShapeKind;
  onChange: (shapeKind: ShapeKind) => void;
}

export function ShapeKindSwitch({ kindList, shapeKind, onChange }: ShapeKindSwitchProps) {
  const t = useTranslations("shapes");

  return (
    <SegmentedControl
      ariaLabel={t("kindLabel")}
      optionList={kindList.map((kind) => ({ id: kind, label: t(KIND_LABEL_KEY[kind]), icon: <ShapeKindIcon shapeKind={kind} /> }))}
      selectedId={shapeKind}
      onSelect={(kind) => onChange(kind as ShapeKind)}
    />
  );
}

interface ShapeStyleControlsProps {
  shapeKind: ShapeKind;
  style: ShapeStyle;
  onChange: (patch: ShapePatch) => void;
}

/** Fill (closed shapes only), stroke, stroke width and corner radius (rectangles only): the same in the tool and the bar. */
export function ShapeStyleControls({ shapeKind, style, onChange }: ShapeStyleControlsProps) {
  const t = useTranslations("shapes");
  const tNumberField = useTranslations("numberField");
  const fillText = useColorPickerText(true);
  const strokeText = useColorPickerText();
  const presetListLabel = tNumberField("presets");

  return (
    <>
      <ToolbarDivider />
      {isClosedShape(shapeKind) && (
        <ColorField
          label={t("fill")}
          color={style.fillColor}
          text={fillText}
          onChange={(fillColor) => onChange({ fillColor })}
        />
      )}
      <ColorField
        label={t("stroke")}
        color={style.strokeColor}
        look="ring"
        text={strokeText}
        onChange={(strokeColor) => strokeColor !== null && onChange({ strokeColor })}
      />
      <NumberField
        label={t("strokeWidth")}
        value={style.strokeWidth}
        unit="pt"
        {...STROKE_WIDTH_RANGE}
        presetList={STROKE_WIDTH_PRESET_LIST}
        presetListLabel={presetListLabel}
        leadIcon={<StrokeWidthIcon />}
        onChange={(strokeWidth) => onChange({ strokeWidth })}
      />
      {shapeKind === "rect" && (
        <NumberField
          label={t("cornerRadius")}
          value={style.cornerRadius}
          unit="pt"
          {...CORNER_RADIUS_RANGE}
          presetList={CORNER_RADIUS_PRESET_LIST}
          presetListLabel={presetListLabel}
          leadIcon={<CornerRadiusIcon />}
          onChange={(cornerRadius) => onChange({ cornerRadius })}
        />
      )}
    </>
  );
}
