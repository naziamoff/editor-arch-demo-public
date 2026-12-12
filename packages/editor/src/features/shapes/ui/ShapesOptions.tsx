import { SHAPE_KIND_LIST } from "../config/shape-config";
import { ShapeKindSwitch, ShapeStyleControls } from "./ShapeStyleControls";
import { useShapeSettings, useShapeSettingsStore } from "./use-shape-settings";

/** The options bar of the shapes tool: what the next shape will be. */
export function ShapesOptions() {
  const store = useShapeSettingsStore();
  const settings = useShapeSettings();
  const { change } = store.getState();

  return (
    <>
      <ShapeKindSwitch kindList={SHAPE_KIND_LIST} shapeKind={settings.shapeKind} onChange={(shapeKind) => change({ shapeKind })} />
      <ShapeStyleControls shapeKind={settings.shapeKind} style={settings} onChange={change} />
    </>
  );
}
