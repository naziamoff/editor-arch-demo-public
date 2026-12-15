import { PDFName } from "pdf-lib";

/** Set on pdf-lib's name factory once it reads escapes in either case. */
const INSTALLED = Symbol.for("vector-pdf/names-in-either-case");

type NameFactory = { of: (name: string) => PDFName; [INSTALLED]?: true };

/**
 * Has pdf-lib read a name's `#` escapes in either case, as the spec and
 * every reader do. Once per process: importing pdf-syntax does it, and so
 * does everything that loads a document, to be sure.
 *
 * pdf-lib decodes them in capitals only. `/Logo#e9` — the name `Logoé` —
 * stayed `Logo#e9` to it, and saved, came out `/Logo#23e9`, another name:
 * the page that drew `/Logo#e9` lost its image on export, edited or not, and
 * after an unlock in the preview too. Mending it after parsing cannot work —
 * `/A#ab` and `/A#23ab` (the name `A#ab`, `#` and all) come out of pdf-lib
 * the same — so the escape is decoded as the name is read: its two digits
 * are put in capitals before pdf-lib decodes them.
 *
 * A name handed over already decoded, holding a `#` of its own before two
 * hex digits, would be read as an escape. Nothing here makes one: `nameKey`
 * writes a `#` as `#23`.
 */
export function decodeNamesInEitherCase(): void {
  const factory = PDFName as unknown as NameFactory;
  if (factory[INSTALLED]) return;
  const of = factory.of;
  factory.of = (name: string) =>
    of(
      name.includes("#")
        ? name.replace(/#[0-9a-f]{2}/gi, (escape) => escape.toUpperCase())
        : name
    );
  factory[INSTALLED] = true;
}

decodeNamesInEitherCase();
