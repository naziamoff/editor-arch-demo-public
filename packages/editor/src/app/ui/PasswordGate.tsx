import { EyeIcon, EyeSlashIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import type { ReportError, ReportWarning } from "@/shared/error-reporting/editor-operation";
import { ErrorReportingProvider } from "@/shared/error-reporting/ErrorReportingProvider";
import type { EditorLocale } from "@/shared/i18n/locales";
import { I18nProvider } from "@/shared/i18n/I18nProvider";
import type { Messages } from "@/shared/i18n/messages";
import { formatFileSize } from "@/shared/lib/file-size";
import styles from "./PasswordGate.module.scss";

/** What the password typed did: opened the file, or was not its password. */
export type UnlockResult = "unlocked" | "incorrect";

interface PasswordGateProps {
  fileName: string;
  byteLength: number;
  locale: EditorLocale;
  messages: Messages;
  /** Tries the password on the file. A failure other than a wrong password rejects: the sdk reports it. */
  onUnlock(password: string): Promise<UnlockResult>;
  reportError: ReportError;
  reportWarning: ReportWarning;
}

/**
 * What a file locked with a password opens behind: the editor waits until the password typed opens it. A wrong one
 * says so and stays selected, to be typed over.
 */
export function PasswordGate({ locale, messages, reportError, reportWarning, ...gateProps }: PasswordGateProps) {
  return (
    <ErrorReportingProvider reportError={reportError} reportWarning={reportWarning}>
      <I18nProvider locale={locale} messages={messages}>
        <div className={styles.gate}>
          <GateCard {...gateProps} />
        </div>
      </I18nProvider>
    </ErrorReportingProvider>
  );
}

function GateCard({ fileName, byteLength, onUnlock }: Pick<PasswordGateProps, "fileName" | "byteLength" | "onUnlock">) {
  const t = useTranslations("passwordGate");
  const locale = useLocale();
  const [typed, setTyped] = useState("");
  const [isShown, setIsShown] = useState(false);
  const [isIncorrect, setIsIncorrect] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed === "" || isChecking) return;

    setIsChecking(true);
    void onUnlock(typed).then(
      (result) => {
        setIsChecking(false);
        if (result === "incorrect") {
          setIsIncorrect(true);
          // Selected, to be typed over.
          inputRef.current?.focus();
          inputRef.current?.select();
        }
      },
      // The sdk reported it; the gate lets the password be tried again.
      () => setIsChecking(false),
    );
  };

  return (
    <form className={styles.card} aria-labelledby="password-gate-title" onSubmit={submit}>
      <h2 id="password-gate-title" className={styles.title}>
        {t("title")}
      </h2>
      <div className={styles.file}>
        <span className={styles.fileIcon} aria-hidden>
          <LockSimpleIcon />
        </span>
        <span className={styles.fileName}>{fileName}</span>
        <span className={styles.fileSize}>{formatFileSize(byteLength, locale)}</span>
      </div>
      <p id="password-gate-label" className={styles.label}>
        {t("label")}
      </p>
      <label className={styles.field} data-invalid={isIncorrect}>
        <input
          ref={inputRef}
          className={styles.input}
          type={isShown ? "text" : "password"}
          aria-labelledby="password-gate-label"
          aria-invalid={isIncorrect}
          aria-describedby={isIncorrect ? "password-gate-error" : undefined}
          placeholder={t("placeholder")}
          spellCheck={false}
          autoComplete="current-password"
          value={typed}
          // Not disabled: that would take the focus away while the password is checked.
          readOnly={isChecking}
          onChange={(event) => {
            setTyped(event.target.value);
            setIsIncorrect(false);
          }}
        />
        <ToolbarButton
          ariaLabel={isShown ? t("hide") : t("show")}
          icon={isShown ? <EyeSlashIcon /> : <EyeIcon />}
          isPressed={isShown}
          onClick={() => setIsShown(!isShown)}
        />
      </label>
      {isIncorrect && (
        <p id="password-gate-error" className={styles.error} role="alert">
          {t("incorrect")}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.unlock} disabled={typed === "" || isChecking}>
          {t("unlock")}
        </button>
      </div>
    </form>
  );
}
