import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useMemo, useState, type KeyboardEvent } from "react";
import { useTranslations } from "use-intl";
import type { FormFieldObject, PageId } from "@editor/document/model/primitive";
import { Switch } from "@editor/ui-kit/Switch";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useFormFieldLabel } from "@/entities/page-object/ui/FormFieldGraphic";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { patchFormField } from "../model/change-form-field";
import type { FormFieldPatch } from "../model/form-field-changes";
import { radioGroupSummaryList } from "../model/radio-group";
import { useRadioGroupActions } from "./use-radio-group-actions";
import styles from "./FormFieldSettings.module.scss";

const TITLE_KEY: Record<FormFieldObject["fieldKind"], "title.text" | "title.checkbox" | "title.radio"> = {
  text: "title.text",
  checkbox: "title.checkbox",
  radio: "title.radio",
};

/** The value of the group menu's last item, which moves the button to a group of its own. */
const NEW_GROUP_VALUE = "new";

/** The group a radio button is in, picked from the file's groups, or a new one; and what a group is for. */
function RadioGroupSetting({ pageId, field }: { pageId: PageId; field: FormFieldObject }) {
  const t = useTranslations("addFields.settings");
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const pageById = useDocumentValue((snapshot) => snapshot.pageById);
  const summaryList = useMemo(
    () => radioGroupSummaryList(pageIdList.flatMap((id) => pageById[id]?.objectList ?? [])),
    [pageIdList, pageById],
  );
  const { moveToGroup } = useRadioGroupActions();
  const ownCount = summaryList.find(({ group }) => group === field.radioGroup)?.buttonCount ?? 1;

  return (
    <label className={styles.setting}>
      <span className={styles.label}>{t("group")}</span>
      <select
        className={styles.input}
        value={String(field.radioGroup)}
        onChange={(event) => moveToGroup(pageId, field, event.target.value === NEW_GROUP_VALUE ? null : Number(event.target.value))}
      >
        {summaryList.map(({ group, buttonCount }) => (
          <option key={group} value={String(group)}>
            {t("groupName", { number: group })} · {t("groupButtons", { count: buttonCount })}
          </option>
        ))}
        {/* A lone button is a group of its own already. */}
        {ownCount > 1 && <option value={NEW_GROUP_VALUE}>{t("newGroup")}</option>}
      </select>
      <span className={styles.note}>{ownCount < 2 ? t("loneNote") : t("groupNote")}</span>
    </label>
  );
}

interface TextSettingProps {
  label: string;
  value: string;
  placeholder: string;
  onCommit: (value: string) => void;
}

/** Typed freely; it reaches the document as one change when the box is left or Enter is pressed. Esc puts it back. */
function TextSetting({ label, value, placeholder, onCommit }: TextSettingProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft !== null && draft.trim() !== value) onCommit(draft.trim());
    setDraft(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      // The draft goes, and Esc does not reach the editor, which would drop the selection.
      event.stopPropagation();
      setDraft(null);
    }
  };

  return (
    <label className={styles.setting}>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        type="text"
        spellCheck={false}
        autoComplete="off"
        placeholder={placeholder}
        value={draft ?? value}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={handleKeyDown}
      />
    </label>
  );
}

/**
 * The selected field's settings, in place of the list of fields: its name and hint, several lines for text, the
 * group of a radio button, and Required, which a radio button shares with its group. The arrow goes back to the list, dropping the selection. Each setting is one undo step.
 */
export function FormFieldSettings({ pageId, field }: { pageId: PageId; field: FormFieldObject }) {
  const t = useTranslations("addFields.settings");
  const defaultName = useFormFieldLabel({ ...field, name: "" });
  const { clearSelection } = useSelectionActions();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const { setRequired } = useRadioGroupActions();

  const patch = (next: FormFieldPatch) =>
    fireAndForget(() => patchFormField({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: field.id, patch: next }));

  return (
    <section className={styles.section} aria-label={t(TITLE_KEY[field.fieldKind])}>
      <header className={styles.header}>
        <ToolbarButton ariaLabel={t("back")} icon={<ArrowLeftIcon />} onClick={clearSelection} />
        <h3 className={styles.title}>{t(TITLE_KEY[field.fieldKind])}</h3>
      </header>
      <TextSetting label={t("name")} value={field.name} placeholder={defaultName} onCommit={(name) => patch({ name })} />
      {/* A radio button's tooltip would be its group's, which one button cannot speak for. */}
      {field.fieldKind !== "radio" && (
        <TextSetting label={t("hint")} value={field.hint} placeholder={t("hintPlaceholder")} onCommit={(hint) => patch({ hint })} />
      )}
      {field.fieldKind === "radio" && <RadioGroupSetting pageId={pageId} field={field} />}
      {field.fieldKind === "text" && (
        <Switch label={t("multiline")} isOn={field.multiline} onChange={(multiline) => patch({ multiline })} />
      )}
      <Switch label={t("required")} isOn={field.required} onChange={(required) => setRequired(pageId, field, required)} />
    </section>
  );
}
