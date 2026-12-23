import { useCallback } from "react";
import type { FormFieldKind, PageId } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { nextOrdinal } from "../model/place-form-field";
import { nextRadioGroup } from "../model/radio-group";

/**
 * Runs `insert`, which commits a new field on the page, then picks the field, so its bar is at hand. Also gives the
 * number for a new field of a kind, counted over the fields of every page.
 */
export function useInsertFormField() {
  const readSnapshot = useReadDocumentSnapshot();
  const fireAndForget = useFireAndForget();
  const { selectObject } = useSelectionActions();

  const insertAndSelect = useCallback(
    (pageId: PageId, insert: () => Promise<void>) => {
      const idSetBefore = new Set(readSnapshot().pageById[pageId]?.objectList.map((pageObject) => pageObject.id));

      fireAndForget(async () => {
        await insert();

        const added = readSnapshot().pageById[pageId]?.objectList.find((pageObject) => !idSetBefore.has(pageObject.id));

        if (added !== undefined) selectObject({ pageId, objectId: added.id });
      });
    },
    [readSnapshot, fireAndForget, selectObject],
  );

  const nextOrdinalOf = useCallback(
    (kind: FormFieldKind) => {
      const snapshot = readSnapshot();

      return nextOrdinal(snapshot.pageIdList.flatMap((id) => snapshot.pageById[id]?.objectList ?? []), kind);
    },
    [readSnapshot],
  );

  const nextRadioGroupOf = useCallback(() => {
    const snapshot = readSnapshot();

    return nextRadioGroup(snapshot.pageIdList.flatMap((id) => snapshot.pageById[id]?.objectList ?? []));
  }, [readSnapshot]);

  return { insertAndSelect, nextOrdinalOf, nextRadioGroupOf };
}
