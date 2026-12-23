import { CheckIcon, MinusIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import { useTranslations } from "use-intl";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { EDITOR_EVENTS } from "@/shared/events/event-catalog";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { addDetectedFields } from "../model/add-detected-fields";
import { fieldsForPlaces } from "../model/detect-places";
import { PlaceIcon } from "./PlaceIcon";
import { useDetectState, useDetectStore } from "./use-detect-store";
import { useFoundPlaces } from "./use-found-places";
import { usePlaceName } from "./use-place-name";
import styles from "./DetectFieldsPanel.module.scss";

/**
 * Detect fields: the places to fill in the file has, each on by default. Turn off what is not a field, on the list
 * or on the page; a row brings its place into view. Add makes the rest fields, as one undo step.
 */
export function DetectFieldsPanel() {
  const t = useTranslations("detectFields");
  const placeName = usePlaceName();
  const placeList = useFoundPlaces();
  const store = useDetectStore();
  const excludedKeySet = useDetectState((state) => state.excludedKeySet);
  const shownKey = useDetectState((state) => state.shownKey);
  const addedCount = useDetectState((state) => state.addedCount);
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const hasFields = useDocumentValue((snapshot) =>
    snapshot.pageIdList.some((pageId) => snapshot.pageById[pageId]?.objectList.some((pageObject) => pageObject.type === "form-field")),
  );
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const includedList = placeList.filter((place) => !excludedKeySet.has(place.key));

  useEffect(() => {
    notifyHostAboutEvent(EDITOR_EVENTS.detectFields.searched, {
      foundCount: placeList.length,
      pageCount: new Set(placeList.map(({ pageId }) => pageId)).size,
    });

    const first = placeList[0];

    if (first !== undefined) store.getState().show(first.key);

    return () => {
      store.getState().setAddedCount(null);
      store.getState().show(null);
    };
    // Once per search: when the tool opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = () => {
    const snapshot = readSnapshot();
    const allObjectList = snapshot.pageIdList.flatMap((pageId) => snapshot.pageById[pageId]?.objectList ?? []);
    const fieldList = fieldsForPlaces(includedList, allObjectList);

    fireAndForget(async () => {
      await addDetectedFields({ commitChange: submitChange, notifyHostAboutEvent }, { fieldList }, { foundCount: placeList.length });
      // What was turned off stays off: the reader said it is not a field.
      store.getState().setAddedCount(fieldList.length);
    });
  };

  if (placeList.length === 0) {
    return (
      <div className={styles.body}>
        {addedCount !== null && (
          <p className={styles.added} role="status">
            {t("added", { count: addedCount })}
          </p>
        )}
        <div className={styles.none}>
          <b>{t(hasFields ? "nothingNewTitle" : "noneTitle")}</b>
          <p>{t(hasFields ? "nothingNewText" : "noneText")}</p>
        </div>
      </div>
    );
  }

  const isAllIn = includedList.length === placeList.length;
  const isNoneIn = includedList.length === 0;

  return (
    <div className={styles.body}>
      {addedCount !== null && (
        <p className={styles.added} role="status">
          {t("added", { count: addedCount })}
        </p>
      )}
      <p className={styles.note}>{t("note")}</p>
      <div className={styles.all}>
        <button
          type="button"
          role="checkbox"
          className={styles.check}
          aria-checked={isAllIn ? true : isNoneIn ? false : "mixed"}
          aria-label={t("all")}
          onClick={() => store.getState().setExcluded(isAllIn ? placeList.map(({ key }) => key) : [])}
        >
          {isAllIn ? <CheckIcon weight="bold" aria-hidden /> : !isNoneIn && <MinusIcon weight="bold" aria-hidden />}
        </button>
        <span>{t("foundCount", { count: placeList.length })}</span>
      </div>
      <ol className={styles.list}>
        {placeList.map((place) => {
          const isIn = !excludedKeySet.has(place.key);
          const name = placeName(place);

          return (
            <li key={place.key} className={styles.row} data-current={place.key === shownKey}>
              <button type="button" role="checkbox" className={styles.check} aria-checked={isIn} aria-label={name} onClick={() => store.getState().toggle(place.key)}>
                {isIn && <CheckIcon weight="bold" aria-hidden />}
              </button>
              <button type="button" className={styles.go} aria-current={place.key === shownKey} onClick={() => store.getState().show(place.key)}>
                <PlaceIcon kind={place.kind} />
                <span className={styles.name}>{name}</span>
                <span className={styles.page}>{t("page", { number: pageIdList.indexOf(place.pageId) + 1 })}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className={styles.add} disabled={isNoneIn} onClick={add}>
        {t("add", { count: includedList.length })}
      </button>
    </div>
  );
}
