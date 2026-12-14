import { useEffect, useState } from "react";
import { useText } from "@/shared/i18n/use-text";
import { signatureTexts } from "../config/texts";
import { DEFAULT_SIGNATURE_COLOR, HANDWRITING_STYLE_LIST } from "../model/signature-config";
import type { SignatureResult } from "../model/signature-result";
import { InkColorSwitch } from "./InkColorSwitch";
import { traceTypedText } from "./trace-picture";
import styles from "./SignatureDialog.module.scss";

interface TypePadProps {
  placeholder: string;
  onChange: (result: SignatureResult | null) => void;
}

/** Type a name and pick one of three handwriting styles; the text is traced into outlines as it is shown. */
export function TypePad({ placeholder, onChange }: TypePadProps) {
  const text = useText(signatureTexts);
  const [value, setValue] = useState("");
  const [styleId, setStyleId] = useState(HANDWRITING_STYLE_LIST[0]?.id ?? "");
  const [color, setColor] = useState(DEFAULT_SIGNATURE_COLOR);
  const fontFamily = HANDWRITING_STYLE_LIST.find((style) => style.id === styleId)?.fontFamily ?? "cursive";

  useEffect(() => {
    const drawing = traceTypedText(value.trim(), fontFamily, color);

    onChange(drawing === null ? null : { drawing, source: "type" });
  }, [value, fontFamily, color, onChange]);

  return (
    <div className={styles.pane}>
      <input
        className={styles.input}
        // The dialog opens on this tab only when the user picks it.
        autoFocus
        aria-label={text("signature.typeLabel")}
        placeholder={placeholder}
        maxLength={60}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <div className={styles.styles} role="radiogroup" aria-label={text("signature.styleLabel")}>
        {HANDWRITING_STYLE_LIST.map((style) => (
          <button
            key={style.id}
            type="button"
            role="radio"
            className={styles.styleOption}
            aria-checked={style.id === styleId}
            style={{ fontFamily: style.fontFamily, color }}
            onClick={() => setStyleId(style.id)}
          >
            {value.trim() === "" ? placeholder : value}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <InkColorSwitch color={color} onChange={setColor} />
      </div>
    </div>
  );
}
