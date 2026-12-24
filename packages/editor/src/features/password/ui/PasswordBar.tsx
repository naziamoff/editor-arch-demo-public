import { EyeIcon, EyeSlashIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { removePassword, setPassword } from "../model/protect-with-password";
import styles from "./PasswordBar.module.scss";

/**
 * The options bar of Password. A file without one: a field to type it, Set password, and a note that it cannot be
 * recovered. A file with one: that it asks for it, Change password (the field again, for the new one) and Remove
 * password. Each is a step of Undo; what is typed stays in the bar until it is set.
 */
export function PasswordBar() {
  const t = useTranslations("password");
  const asksForPassword = useDocumentValue((snapshot) => snapshot.asksForPassword);
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const [typed, setTyped] = useState("");
  const [isShown, setIsShown] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const deps = { commitChange: submitChange, notifyHostAboutEvent };
  const isFormShown = !asksForPassword || isChanging;

  // The field takes the keys as soon as it shows: when the tool opens, and on Change password.
  useEffect(() => {
    if (isFormShown) inputRef.current?.focus({ preventScroll: true });
  }, [isFormShown]);

  const closeForm = () => {
    setTyped("");
    setIsShown(false);
    setIsChanging(false);
  };

  const submit = () => {
    const password = typed;

    if (password === "") return;

    fireAndForget(async () => {
      await setPassword(deps, password, asksForPassword);
      closeForm();
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      // One step back at a time: what is typed, then Change, then the field itself.
      event.preventDefault();
      event.stopPropagation();
      if (typed !== "") setTyped("");
      else if (isChanging) closeForm();
      else event.currentTarget.blur();
    }
  };

  if (!isFormShown) {
    return (
      <>
        <span className={styles.state} role="status">
          <LockSimpleIcon className={styles.stateIcon} aria-hidden />
          {t("state")}
        </span>
        <ToolbarDivider />
        <ToolbarButton label={t("change")} onClick={() => setIsChanging(true)} />
        <ToolbarButton label={t("remove")} tone="danger" onClick={() => fireAndForget(() => removePassword(deps))} />
      </>
    );
  }

  const fieldLabel = isChanging ? t("newPasswordLabel") : t("passwordLabel");

  return (
    <>
      <label className={styles.field}>
        <LockSimpleIcon className={styles.fieldIcon} aria-hidden />
        <input
          ref={inputRef}
          className={styles.input}
          type={isShown ? "text" : "password"}
          aria-label={fieldLabel}
          placeholder={fieldLabel}
          spellCheck={false}
          autoComplete="new-password"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <ToolbarButton
          ariaLabel={isShown ? t("hide") : t("show")}
          icon={isShown ? <EyeSlashIcon /> : <EyeIcon />}
          isPressed={isShown}
          onClick={() => setIsShown(!isShown)}
        />
      </label>
      <button type="button" className={styles.submit} disabled={typed === ""} onClick={submit}>
        {isChanging ? t("change") : t("set")}
      </button>
      {isChanging && <ToolbarButton label={t("cancel")} onClick={closeForm} />}
      <ToolbarDivider />
      <span className={styles.note}>{t("note")}</span>
    </>
  );
}
