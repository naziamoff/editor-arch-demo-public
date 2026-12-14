import type { ShapeKind, ShapePatch, ShapeStyle } from "@editor/document/model/primitive";
import { isClosedShape } from "@editor/geometry/shape-path";
import { ColorField } from "@editor/ui-kit/ColorField";
import { CornerRadiusIcon, StrokeWidthIcon } from "@editor/ui-kit/FieldIcons";
import { NumberField } from "@editor/ui-kit/NumberField";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { sharedTexts } from "@/shared/config/texts";
import { useText } from "@/shared/i18n/use-text";
import { useColorPickerText } from "@/shared/ui/use-color-picker-text";
import {
  CORNER_RADIUS_PRESET_LIST,
  CORNER_RADIUS_RANGE,
  STROKE_WIDTH_PRESET_LIST,
  STROKE_WIDTH_RANGE,
} from "../config/shape-config";
import { shapesTexts } from "../config/texts";
import { ShapeKindIcon } from "./ShapeKindIcon";

interface ShapeKindSwitchProps {
  kindList: ShapeKind[];
  shapeKind: ShapeKind;
  onChange: (shapeKind: ShapeKind) => void;
}

export function ShapeKindSwitch({ kindList, shapeKind, onChange }: ShapeKindSwitchProps) {
  const text = useText(shapesTexts);

  return (
    <SegmentedControl
      ariaLabel={text("shapes.kindLabel")}
      optionList={kindList.map((kind) => ({ id: kind, label: text(`shapes.${kind}`), icon: <ShapeKindIcon shapeKind={kind} /> }))}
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
  const text = useText(shapesTexts);
  const fillText = useColorPickerText(true);
  const strokeText = useColorPickerText();
  const sharedText = useText(sharedTexts);
  const presetListLabel = sharedText("numberField.presets");

  return (
    <>
      <ToolbarDivider />
      {isClosedShape(shapeKind) && (
        <ColorField
          label={text("shapes.fill")}
          color={style.fillColor}
          text={fillText}
          onChange={(fillColor) => onChange({ fillColor })}
        />
      )}
      <ColorField
        label={text("shapes.stroke")}
        color={style.strokeColor}
        look="ring"
        text={strokeText}
        onChange={(strokeColor) => strokeColor !== null && onChange({ strokeColor })}
      />
      <NumberField
        label={text("shapes.strokeWidth")}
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
          label={text("shapes.cornerRadius")}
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
