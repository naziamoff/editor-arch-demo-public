import { TextTIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useActivatedObject } from "@/entities/selection/ui/use-activated-object";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { useText } from "@/shared/i18n/use-text";

export const ADD_TEXT_TOOL_ID = "add-text";
const ADD_TEXT_COLOR = "#2F7BFF";

export function AddTextToolButton() {
  const isActive = useIsToolActive(ADD_TEXT_TOOL_ID);
  const { activateTool, deactivateTool } = useToolActions();
  const text = useText();
  const activatedObject = useActivatedObject();
  const processedActivationRef = useRef<typeof activatedObject>(null);
  const isActivatedEditorText = useDocumentValue((snapshot) => {
    if (activatedObject === null) {
      return false;
    }

    const pageObject = snapshot.pageById[activatedObject.pageId]?.objectList.find(
      (candidate) => candidate.id === activatedObject.objectId,
    );

    if (pageObject?.type !== "text") return false;

    return snapshot.pageById[activatedObject.pageId]?.sessionAddedIdSet.has(pageObject.id) === true;
  });

  useEffect(() => {
    if (activatedObject === null || processedActivationRef.current === activatedObject) {
      return;
    }

    if (!isActivatedEditorText) {
      return;
    }

    processedActivationRef.current = activatedObject;

    if (!isActive) {
      activateTool(ADD_TEXT_TOOL_ID);
    }
  }, [activatedObject, isActivatedEditorText, isActive, activateTool]);

  return (
    <ToolbarButton
      label={text("addText.toolLabel")}
      icon={<TextTIcon weight="duotone" />}
      accentColor={ADD_TEXT_COLOR}
      shortcut="T"
      description={text("addText.toolDescription")}
      isPressed={isActive}
      onClick={() => (isActive ? deactivateTool() : activateTool(ADD_TEXT_TOOL_ID))}
    />
  );
}
