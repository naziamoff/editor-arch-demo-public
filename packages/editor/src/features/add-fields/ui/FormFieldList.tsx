import { TrashIcon } from "@phosphor-icons/react";
import { useId, useMemo, useRef } from "react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useFormFieldLabel } from "@/entities/page-object/ui/FormFieldGraphic";
import { useSelectedObject } from "@/entities/selection/ui/use-selected-object";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { FORM_FIELD_KIND_LIST } from "../config/form-field-kind";
import { deleteFormField } from "../model/change-form-field";
import { listFormFields, type FormFieldListEntry } from "../model/list-form-fields";
import { bringObjectIntoView } from "./bring-object-into-view";
import { KindIcon } from "./KindIcon";
import styles from "./FormFieldList.module.scss";

interface RowProps {
  entry: FormFieldListEntry;
  isSelected: boolean;
  onGo: (entry: FormFieldListEntry) => void;
  onDelete: (entry: FormFieldListEntry) => void;
}

function FormFieldRow({ entry, isSelected, onGo, onDelete }: RowProps) {
  const t = useTranslations("addFields.list");
  const label = useFormFieldLabel(entry.field);
  const kindEntry = FORM_FIELD_KIND_LIST.find((candidate) => candidate.kind === entry.field.fieldKind);

  return (
    <li className={styles.row} data-selected={isSelected}>
      <button type="button" className={styles.go} aria-current={isSelected} onClick={() => onGo(entry)}>
        {kindEntry !== undefined && <KindIcon entry={kindEntry} size={16} />}
        <span className={styles.name}>{label}</span>
        <span className={styles.page}>{t("page", { number: entry.pageIndex + 1 })}</span>
      </button>
      <span className={styles.delete}>
        <ToolbarButton ariaLabel={t("delete", { name: label })} icon={<TrashIcon />} tone="danger" onClick={() => onDelete(entry)} />
      </span>
    </li>
  );
}

/**
 * Every field of the file, page by page: a row picks its field and brings it into view, and the bin on the row
 * deletes it. Not there while the file has no fields.
 */
export function FormFieldList() {
  const t = useTranslations("addFields.list");
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const pageById = useDocumentValue((snapshot) => snapshot.pageById);
  const entryList = useMemo(() => listFormFields(pageIdList, pageById), [pageIdList, pageById]);
  const selectedObject = useSelectedObject();
  const { selectObject, clearSelection } = useSelectionActions();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const listRef = useRef<HTMLElement>(null);
  const titleId = useId();

  if (entryList.length === 0) {
    return null;
  }

  const go = ({ pageId, field }: FormFieldListEntry) => {
    selectObject({ pageId, objectId: field.id });
    bringObjectIntoView(listRef.current?.closest("[data-surface]") ?? document, field.id);
  };

  const remove = ({ pageId, pageIndex, field }: FormFieldListEntry) => {
    if (selectedObject?.objectId === field.id) clearSelection();
    fireAndForget(() => deleteFormField({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: field.id }, pageIndex));
  };

  return (
    <section ref={listRef} className={styles.section} aria-labelledby={titleId}>
      <h3 className={styles.title}>
        <span id={titleId}>{t("title")}</span>
        <span className={styles.count}>{entryList.length}</span>
      </h3>
      <ol className={styles.list}>
        {entryList.map((entry) => (
          <FormFieldRow
            key={entry.field.id}
            entry={entry}
            isSelected={selectedObject?.objectId === entry.field.id}
            onGo={go}
            onDelete={remove}
          />
        ))}
      </ol>
    </section>
  );
}
