import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useFormFieldLabel } from "@/entities/page-object/ui/FormFieldGraphic";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { SignatureDialog } from "@/entities/signature/ui/SignatureDialog";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { EDITOR_EVENTS } from "@/shared/events/event-catalog";
import { clearForm } from "../model/fill-form-field";
import { isStopFilled, isStopRequired, stopIndexOf, type FillStop } from "../model/fill-stops";
import { useFillActions } from "./use-fill-actions";
import { useFillState, useFillStore } from "./use-fill-store";
import { useFillStops } from "./use-fill-stops";
import styles from "./FillBar.module.scss";

const SIGNATURE_SOURCE_LIST = ["draw", "type", "upload"] as const;

/** The stop's name: a radio group of several buttons by its number, any other field by its own. */
function StopName({ stop }: { stop: FillStop }) {
  const t = useTranslations("fillFields");
  const first = stop.fieldList[0]?.field;
  const label = useFormFieldLabel(first ?? { fieldKind: "text", ordinal: 0, name: "" });

  if (first?.fieldKind === "radio" && stop.fieldList.length > 1) return <>{t("groupName", { number: first.radioGroup ?? 1 })}</>;

  return <>{label}</>;
}

/**
 * The options bar of Fill in: where the reader is in the form and the way to the next field, Clear all and Finish.
 * Finish leaves the tool when every required field has something; otherwise it says how many are empty and shows the
 * first. Opening the tool goes to the first field not yet filled in.
 */
export function FillBar() {
  const t = useTranslations("fillFields");
  const stopList = useFillStops();
  const store = useFillStore();
  const currentFieldId = useFillState((state) => state.currentFieldId);
  // Asked for by Finish; from then on it counts as the reader fills in, and goes once none is left.
  const isRequiredLeftShown = useFillState((state) => state.requiredLeftCount !== null);
  const signingField = useFillState((state) => state.signingField);
  const { deactivateTool } = useToolActions();
  const { clearSelection } = useSelectionActions();
  const { readStopList, goToStop, step, fill, deps, fireAndForget } = useFillActions();
  const index = stopIndexOf(stopList, currentFieldId);
  const current = stopList[Math.max(0, index)];
  const requiredLeftCount = stopList.filter((stop) => isStopRequired(stop) && !isStopFilled(stop)).length;

  useEffect(() => {
    // The selected field's bar would stand over the field being filled in.
    clearSelection();

    const openingList = readStopList();

    if (stopIndexOf(openingList, store.getState().currentFieldId) < 0) goToStop(openingList.find((stop) => !isStopFilled(stop)) ?? openingList[0]);

    return () => store.getState().setRequiredLeftCount(null);
    // Once, when the tool opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goToFirstRequiredLeft = () => goToStop(readStopList().find((stop) => isStopRequired(stop) && !isStopFilled(stop)));

  const finish = () => {
    const finalList = readStopList();
    const requiredLeftList = finalList.filter((stop) => isStopRequired(stop) && !isStopFilled(stop));

    deps.notifyHostAboutEvent(EDITOR_EVENTS.fillIn.finished, {
      stopCount: finalList.length,
      filledCount: finalList.filter(isStopFilled).length,
      requiredLeftCount: requiredLeftList.length,
    });

    if (requiredLeftList.length === 0) {
      deactivateTool();

      return;
    }

    store.getState().setRequiredLeftCount(requiredLeftList.length);
    goToStop(requiredLeftList[0]);
  };

  const clearAll = () => {
    store.getState().setRequiredLeftCount(null);
    fireAndForget(async () => {
      await clearForm(deps, readStopList());
      goToStop(readStopList()[0]);
    });
  };

  const signature = (
    <SignatureDialog
      isOpen={signingField !== null}
      titleKey="signature.dialogTitle"
      typePlaceholderKey="signature.typePlaceholder"
      sourceList={SIGNATURE_SOURCE_LIST}
      onUse={(result) => {
        if (signingField !== null) fill(signingField, { signature: result.drawing });
        store.getState().finishSigning(result);
      }}
      onClose={() => store.getState().finishSigning(null)}
    />
  );

  if (current === undefined) return <span className={styles.note}>{t("noFields")}</span>;

  return (
    <>
      <ToolbarButton ariaLabel={t("previous")} icon={<CaretLeftIcon />} shortcut="⇧Tab" onClick={() => step(-1)} />
      <span className={styles.position} aria-live="polite">
        <b className={styles.name}>
          <StopName stop={current} />
        </b>
        <span>{t("position", { number: Math.max(0, index) + 1, total: stopList.length })}</span>
      </span>
      <ToolbarButton ariaLabel={t("next")} icon={<CaretRightIcon />} shortcut="Tab" onClick={() => step(1)} />
      <ToolbarDivider />
      {isRequiredLeftShown && requiredLeftCount > 0 && (
        <span className={styles.notice} role="status">
          {t("requiredLeft", { count: requiredLeftCount })}
          <button type="button" className={styles.link} onClick={goToFirstRequiredLeft}>
            {t("show")}
          </button>
        </span>
      )}
      <ToolbarButton label={t("clearAll")} onClick={clearAll} />
      <button type="button" className={styles.finish} onClick={finish}>
        {t("finish")}
      </button>
      {signature}
    </>
  );
}
