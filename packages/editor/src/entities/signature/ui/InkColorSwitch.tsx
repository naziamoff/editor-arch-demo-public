import { useText } from "@/shared/i18n/use-text";
import { signatureTexts } from "../config/texts";
import { SIGNATURE_COLOR_LIST } from "../model/signature-config";
import styles from "./SignatureDialog.module.scss";

interface InkColorSwitchProps {
  color: string;
  onChange: (color: string) => void;
}

export function InkColorSwitch({ color, onChange }: InkColorSwitchProps) {
  const text = useText(signatureTexts);

  return (
    <div className={styles.inks} role="radiogroup" aria-label={text("signature.colorLabel")}>
      {SIGNATURE_COLOR_LIST.map((ink) => (
        <button
          key={ink.color}
          type="button"
          role="radio"
          className={styles.ink}
          aria-checked={ink.color === color}
          aria-label={text(ink.labelKey)}
          title={text(ink.labelKey)}
          style={{ color: ink.color }}
          onClick={() => onChange(ink.color)}
        >
          <span />
        </button>
      ))}
    </div>
  );
}
