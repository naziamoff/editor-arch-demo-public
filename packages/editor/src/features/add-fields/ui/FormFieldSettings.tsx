import { ArrowLeftIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "use-intl";
import { DATE_FORMAT_LIST, DEFAULT_DATE_FORMAT, formatDate } from "@/shared/lib/date-format";
import type { DateFormat, FormFieldObject, PageId } from "@editor/document/model/primitive";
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

const TITLE_KEY: Record<FormFieldObject["fieldKind"], `title.${FormFieldObject["fieldKind"]}`> = {
  text: "title.text",
  checkbox: "title.checkbox",
  radio: "title.radio",
  dropdown: "title.dropdown",
  date: "title.date",
  signature: "title.signature",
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

/** The day each format is shown with: the last of a year, so every part has two digits. */
const SAMPLE_DAY = { year: 2026, month: 12, day: 31 };

/** How a date field writes the day, each format shown as a sample date. */
function DateFormatSetting({ dateFormat, onChange }: { dateFormat: DateFormat; onChange: (dateFormat: DateFormat) => void }) {
  const t = useTranslations("addFields.settings");

  return (
    <label className={styles.setting}>
      <span className={styles.label}>{t("dateFormat")}</span>
      <select
        className={styles.input}
        value={dateFormat}
        onChange={(event) => onChange(DATE_FORMAT_LIST.find((format) => format === event.target.value) ?? DEFAULT_DATE_FORMAT)}
      >
        {DATE_FORMAT_LIST.map((format) => (
          <option key={format} value={format}>
            {formatDate(SAMPLE_DAY, format)}
          </option>
        ))}
      </select>
      <span className={styles.note}>{t("dateFormatNote")}</span>
    </label>
  );
}

interface OptionListSettingProps {
  optionList: readonly string[];
  onChange: (optionList: string[]) => void;
}

/**
 * The options of a dropdown, one box each, in order. An option is kept when its box is left, as one change; Enter
 * goes to the next box, or from the last one adds an option. A new option starts empty, with the caret in it.
 */
function OptionListSetting({ optionList, onChange }: OptionListSettingProps) {
  const t = useTranslations("addFields.settings");
  const [draft, setDraft] = useState<{ index: number; value: string } | null>(null);
  // Leaving a box keeps its option, and a click on Delete or Enter may come before the field shows that change:
  // each step starts from the list last sent, and a draft is kept only once.
  const latestListRef = useRef(optionList);
  const draftRef = useRef(draft);
  const listRef = useRef<HTMLDivElement>(null);
  // The option whose box takes the caret once it is drawn.
  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  latestListRef.current = optionList;
  draftRef.current = draft;

  useEffect(() => {
    if (focusIndex === null) return;

    listRef.current?.querySelectorAll("input")[focusIndex]?.focus();
    setFocusIndex(null);
  }, [focusIndex, optionList.length]);

  const send = (next: string[]) => {
    latestListRef.current = next;
    onChange(next);
  };

  /** The list with the draft in its place; the draft is gone after. */
  const takeDraft = (): string[] => {
    const current = draftRef.current;
    const list = [...latestListRef.current];

    draftRef.current = null;
    setDraft(null);
    if (current !== null && current.index < list.length) list[current.index] = current.value.trim();

    return list;
  };

  const commit = () => {
    const list = takeDraft();

    if (list.some((option, index) => option !== latestListRef.current[index])) send(list);
  };

  const add = () => {
    const list = takeDraft();

    send([...list, ""]);
    setFocusIndex(list.length);
  };

  const remove = (index: number) => send(takeDraft().filter((_, other) => other !== index));

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (index === latestListRef.current.length - 1) {
        add();
      } else {
        commit();
        setFocusIndex(index + 1);
      }
    } else if (event.key === "Escape") {
      event.stopPropagation();
      draftRef.current = null;
      setDraft(null);
    }
  };

  return (
    <div className={styles.setting} role="group" aria-label={t("options")}>
      <span className={styles.label}>{t("options")}</span>
      <div className={styles.optionList} ref={listRef}>
        {optionList.map((option, index) => {
          const placeholder = t("optionPlaceholder", { number: index + 1 });

          return (
            // Options may repeat while they are written, so the place is what tells them apart.
            <span key={index} className={styles.option}>
              <input
                className={styles.input}
                type="text"
                spellCheck={false}
                autoComplete="off"
                aria-label={placeholder}
                placeholder={placeholder}
                value={draft?.index === index ? draft.value : option}
                onChange={(event) => {
                  draftRef.current = { index, value: event.target.value };
                  setDraft(draftRef.current);
                }}
                onBlur={commit}
                onKeyDown={(event) => handleKeyDown(event, index)}
              />
              <ToolbarButton
                ariaLabel={t("deleteOption", { option: option === "" ? placeholder : option })}
                icon={<TrashIcon />}
                tone="danger"
                onClick={() => remove(index)}
              />
            </span>
          );
        })}
      </div>
      <button type="button" className={styles.addOption} onClick={add}>
        <PlusIcon aria-hidden />
        {t("addOption")}
      </button>
    </div>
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
 * group of a radio button, the options of a dropdown, the format of a date, and Required, which a radio button shares with its group. The arrow goes back to the list, dropping the selection. Each setting is one undo step.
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
      {/* A radio button's tooltip would be its group's, which one button cannot speak for; a signature's place says it all. */}
      {field.fieldKind !== "radio" && field.fieldKind !== "signature" && (
        <TextSetting label={t("hint")} value={field.hint} placeholder={t("hintPlaceholder")} onCommit={(hint) => patch({ hint })} />
      )}
      {field.fieldKind === "radio" && <RadioGroupSetting pageId={pageId} field={field} />}
      {field.fieldKind === "date" && (
        <DateFormatSetting dateFormat={field.dateFormat ?? DEFAULT_DATE_FORMAT} onChange={(dateFormat) => patch({ dateFormat })} />
      )}
      {field.fieldKind === "dropdown" && <OptionListSetting optionList={field.optionList} onChange={(optionList) => patch({ optionList })} />}
      {field.fieldKind === "text" && (
        <Switch label={t("multiline")} isOn={field.multiline} onChange={(multiline) => patch({ multiline })} />
      )}
      <Switch label={t("required")} isOn={field.required} onChange={(required) => setRequired(pageId, field, required)} />
    </section>
  );
}
