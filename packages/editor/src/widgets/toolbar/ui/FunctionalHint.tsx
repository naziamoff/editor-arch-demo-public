import { useEffect } from "react";
import { useFunctionalActions } from "@/entities/functional/ui/use-functional-actions";
import type { FunctionalDefinition } from "@/shared/config/functional";
import { useTranslations } from "@/shared/i18n/use-translations";
import styles from "./Toolbar.module.scss";

/** The first time a block opens, one short note under its tools. Escape or the button closes it. */
export function FunctionalHint({ functional }: { functional: FunctionalDefinition }) {
  const { dismissHint } = useFunctionalActions();
  const t = useTranslations();
  const hint = functional.hint;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissHint();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dismissHint]);

  if (hint === undefined) {
    return null;
  }

  return (
    <div className={styles.hint} role="status" data-functional-hint={functional.id}>
      <b className={styles.hintTitle}>{t(hint.titleKey)}</b>
      <p className={styles.hintText}>{t(hint.textKey)}</p>
      <div className={styles.hintFoot}>
        <button type="button" className={styles.hintButton} onClick={dismissHint}>
          {t("functional.hintClose")}
        </button>
      </div>
    </div>
  );
}
