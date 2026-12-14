import type { PageObjectOfType } from "@editor/document/model/primitive";
import { SignatureGraphic } from "./SignatureGraphic";
import styles from "./SignatureTypeLook.module.scss";

/** How the page and the thumbnails show a signature object; the app's registry puts it with the other types. */
export const signatureTypeLook = {
  // The whole box takes the pointer: a signature is small and its ink is thin.
  boxClassName: styles.signatureBox,
  renderOnPage: (signature: PageObjectOfType<"signature">) => (
    <SignatureGraphic drawing={signature.drawing} width={signature.width} height={signature.height} />
  ),
  renderOnThumbnail: (signature: PageObjectOfType<"signature">) => (
    <div className={styles.signatureMark} style={{ left: signature.position.x, top: signature.position.y }}>
      <SignatureGraphic drawing={signature.drawing} width={signature.width} height={signature.height} />
    </div>
  ),
  initialBounds: (signature: PageObjectOfType<"signature">) => ({ width: signature.width, height: signature.height }),
  resizeMode: "keep-ratio" as const,
  rotatable: true,
};
