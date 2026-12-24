import { AsteriskIcon, CopyIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";
import { useTranslations } from "use-intl";
import type { FormFieldObject, PageId } from "@editor/document/model/primitive";
import { NumberField } from "@editor/ui-kit/NumberField";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { ObjectBarItemProps } from "@/shared/config/feature-definition";
import { FONT_SIZE_PRESET_LIST, FONT_SIZE_RANGE } from "../config/form-field-bar";
import { duplicateFormField, patchFormField, type DuplicateFormFieldVia } from "../model/change-form-field";
import { copyFormField } from "../model/copy-form-field";
import type { FormFieldPatch } from "../model/form-field-changes";
import { isDuplicateShortcut } from "../model/is-duplicate-shortcut";
import { useCopyFormField, usePasteFormField } from "./use-field-clipboard";
import { useInsertFormField } from "./use-insert-form-field";
import { useRadioGroupActions } from "./use-radio-group-actions";

/** As the tooltip shows it: ⌘ on Apple keyboards, Ctrl elsewhere. */
const DUPLICATE_SHORTCUT = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘D" : "Ctrl+D";

/** The selected field's bar: Required, font size (for text, a dropdown and a date) and Duplicate; each change is one undo step. */
export function FormFieldBarItem({ pageId, pageObject }: ObjectBarItemProps) {
  if (pageObject.type !== "form-field") {
    return null;
  }

  return <FormFieldControls pageId={pageId} field={pageObject} />;
}

function FormFieldControls({ pageId, field }: { pageId: PageId; field: FormFieldObject }) {
  const t = useTranslations("addFields.bar");
  const tNumberField = useTranslations("numberField");
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const { insertAndSelect, nextOrdinalOf } = useInsertFormField();
  // Required of a radio button is its whole group's.
  const { setRequired } = useRadioGroupActions();
  // Inside the editor, so a paste finds this editor's pages.
  const anchorRef = useRef<HTMLSpanElement>(null);

  useCopyFormField(pageId, field);
  usePasteFormField(anchorRef);

  const patch = (next: FormFieldPatch) =>
    fireAndForget(() => patchFormField({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: field.id, patch: next }));

  const duplicate = (via: DuplicateFormFieldVia) => {
    const snapshot = readSnapshot();
    const page = snapshot.pageById[pageId];

    if (page === undefined) return;

    const copy = copyFormField(field, page, nextOrdinalOf(field.fieldKind), page.turn);

    insertAndSelect(pageId, () =>
      duplicateFormField(
        { commitChange: submitChange, notifyHostAboutEvent },
        { pageId, field: copy },
        { pageIndex: snapshot.pageIdList.indexOf(pageId), via },
      ),
    );
  };

  // The shortcut always copies the field as it is now, without listening anew on every change.
  const duplicateRef = useRef(duplicate);

  duplicateRef.current = duplicate;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isShortcut = isDuplicateShortcut({
        key: event.key,
        isModifierPressed: (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey,
        targetTagName: event.target instanceof HTMLElement ? event.target.tagName : null,
      });

      if (!isShortcut) return;

      // The browser would bookmark the page.
      event.preventDefault();
      if (!event.repeat) duplicateRef.current("shortcut");
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <ToolbarButton
        label={t("required")}
        icon={<AsteriskIcon />}
        isPressed={field.required}
        onClick={() => setRequired(pageId, field, !field.required)}
      />
      {(field.fieldKind === "text" || field.fieldKind === "dropdown" || field.fieldKind === "date") && (
        <NumberField
          label={t("fontSize")}
          value={field.fontSize}
          autoLabel={t("fontSizeAuto")}
          unit="pt"
          {...FONT_SIZE_RANGE}
          presetList={FONT_SIZE_PRESET_LIST}
          presetListLabel={tNumberField("presets")}
          onChange={(fontSize: number | null) => patch({ fontSize })}
        />
      )}
      <ToolbarDivider />
      <ToolbarButton ariaLabel={t("duplicate")} icon={<CopyIcon />} shortcut={DUPLICATE_SHORTCUT} onClick={() => duplicate("button")} />
      <span ref={anchorRef} hidden />
    </>
  );
}
