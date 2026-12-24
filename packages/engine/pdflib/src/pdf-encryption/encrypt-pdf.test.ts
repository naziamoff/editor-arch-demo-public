import { PDFDocument, StandardFonts } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { loadPdfWithFault } from "../load-pdf-with-fault";
import { encryptWithPassword } from "./encrypt-pdf";

async function plainPdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);

  document.setTitle("Quarterly report");
  document.addPage([400, 400]).drawText("Hello, reader", { x: 40, y: 340, size: 16, font });

  const form = document.getForm();
  const field = form.createTextField("company");

  field.setText("Acme Ltd");
  field.addToPage(document.getPage(0), { x: 40, y: 200, width: 200, height: 24 });

  return document.save();
}

/** What pdf.js, the reader the editor itself uses, makes of the file when given `password`. */
async function readWith(bytes: Uint8Array, password?: string) {
  const document = await getDocument({ data: bytes.slice(), password, useSystemFonts: false, isEvalSupported: false }).promise;

  try {
    const page = await document.getPage(1);
    const text = (await page.getTextContent()).items.map((item) => ("str" in item ? item.str : "")).join("|");
    const fieldValue = (await page.getAnnotations()).find((annotation) => annotation.fieldName === "company")?.fieldValue;
    const { info } = (await document.getMetadata()) as { info: { Title?: string } };

    return { text, fieldValue, title: info.Title };
  } finally {
    await document.destroy();
  }
}

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error,
  );
}

describe("encryptWithPassword", () => {
  it("opens with the password: the page's text, the form's values and the file's details read as before", async () => {
    const locked = await encryptWithPassword(await plainPdf(), "s3cret-pass");

    expect(await readWith(locked, "s3cret-pass")).toEqual({ text: "Hello, reader", fieldValue: "Acme Ltd", title: "Quarterly report" });
  });

  it("does not open without the password, nor with a wrong one", async () => {
    const locked = await encryptWithPassword(await plainPdf(), "s3cret-pass");

    expect(await failureOf(readWith(locked))).toMatchObject({ name: "PasswordException", code: 1 });
    expect(await failureOf(readWith(locked, "wrong"))).toMatchObject({ name: "PasswordException", code: 2 });
  });

  it("leaves no text of the file readable in its bytes", async () => {
    const locked = await encryptWithPassword(await plainPdf(), "s3cret-pass");
    const raw = new TextDecoder("latin1").decode(locked);

    expect(raw).not.toContain("Acme Ltd");
    expect(raw).not.toContain("Quarterly report");
    expect(raw).toContain("/AESV3");
  });

  it("is locked for the writer too: opening it asks for the password", async () => {
    const locked = await encryptWithPassword(await plainPdf(), "s3cret-pass");

    expect(await failureOf(loadPdfWithFault(locked))).toMatchObject({ fault: { code: "password-required" } });
  });

  it("encrypts each file under its own key: the same file and password give different bytes", async () => {
    const plain = await plainPdf();

    expect(await encryptWithPassword(plain, "s3cret-pass")).not.toEqual(await encryptWithPassword(plain, "s3cret-pass"));
  });
});
