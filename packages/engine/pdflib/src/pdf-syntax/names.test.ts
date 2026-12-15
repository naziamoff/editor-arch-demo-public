import { PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import "./names.js";

/** A page naming a form `name` for every entry, and a font whose base name is `face`. */
async function naming(names: readonly string[], face = "Helvetica"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([200, 200]);
  const xobjects = doc.context.obj({});
  names.forEach((name, index) => {
    const form = doc.context.register(
      doc.context.stream(`0 0 ${10 * (index + 1)} 10 re f`, {
        Type: "XObject",
        Subtype: "Form",
        BBox: [0, 0, 200, 200],
      })
    );
    xobjects.set(PDFName.of(name), form);
  });
  page.node.Resources()?.set(PDFName.of("XObject"), xobjects);
  page.node.Resources()?.set(
    PDFName.of("Font"),
    doc.context.obj({
      F1: { Type: "Font", Subtype: "Type1", BaseFont: PDFName.of(face) },
    })
  );
  return doc.save({ useObjectStreams: false });
}

/** The same bytes, with every `from` written `to` — as another writer spells it. */
const respelled = (bytes: Uint8Array, from: string, to: string): Uint8Array =>
  Uint8Array.from(
    Buffer.from(Buffer.from(bytes).toString("latin1").split(from).join(to), "latin1")
  );

const text = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");

/** The page's form names as pdf-lib holds them, decoded. */
const namesOn = async (bytes: Uint8Array) =>
  (await PDFDocument.load(bytes))
    .getPage(0)
    .node.Resources()
    ?.lookup(PDFName.of("XObject"), PDFDict)
    .keys()
    .map((key) => key.decodeText());

describe("names, as pdf-lib reads them", () => {
  // `/Logo#e9` is `Logoé`; pdf-lib kept it `Logo#e9` and wrote `/Logo#23e9`.
  it("decodes an escape written in lower case, and saves it so", async () => {
    const written = respelled(
      respelled(await naming(["Logoé"], "Café-Bold"), "/Logo#E9", "/Logo#e9"),
      "/Caf#E9-Bold",
      "/Caf#e9-Bold"
    );
    expect(await namesOn(written)).toEqual(["Logoé"]);
    const saved = text(
      await (await PDFDocument.load(written)).save({ useObjectStreams: false })
    );
    expect(saved).not.toContain("#23");
    expect(saved).toContain("/Logo#E9");
    expect(saved).toContain("/BaseFont /Caf#E9-Bold");
  });

  // `/A#23ab` is `A#ab`, `#` and all; `/B#ab` is `B«`. Decoded once, both.
  it("keeps a # that is part of the name, and decodes once", async () => {
    const written = respelled(await naming(["A#23ab", "B«"]), "/B#AB", "/B#ab");
    expect(await namesOn(written)).toEqual(["A#ab", "B«"]);
    const saved = text(
      await (await PDFDocument.load(written)).save({ useObjectStreams: false })
    );
    expect(saved).toContain("/A#23ab ");
    expect(saved).toContain("/B#AB ");
  });

  // Written `/L#23e9` by an earlier save, it is `L#e9` to every reader.
  it("reads a name an earlier save re-spelled as the name it now is", async () => {
    const written = respelled(await naming(["Lé"]), "/L#E9", "/L#23e9");
    expect(await namesOn(written)).toEqual(["L#e9"]);
  });

  // `/Im#e9` and `/Im#E9` are one name: a reader keeps the later value.
  it("keeps the later of a key written twice, as a reader does", async () => {
    const written = respelled(
      respelled(await naming(["ImXXX", "ImYYY"]), "/ImXXX", "/Im#e9"),
      "/ImYYY",
      "/Im#E9"
    );
    const doc = await PDFDocument.load(written);
    const xobjects = doc
      .getPage(0)
      .node.Resources()
      ?.lookup(PDFName.of("XObject"), PDFDict);
    expect(xobjects?.keys().map((key) => key.decodeText())).toEqual(["Imé"]);
    const form = xobjects?.lookup(PDFName.of("Imé"));
    expect(form).toBeInstanceOf(PDFRawStream);
    const content = String.fromCharCode(
      ...decodePDFRawStream(form as PDFRawStream).decode()
    );
    expect(content).toContain("0 0 20 10 re f");
  });
});
