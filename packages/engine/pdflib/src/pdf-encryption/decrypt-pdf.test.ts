import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { decryptWithPassword, mayBeLocked } from "./decrypt-pdf";
import { encryptWithPassword } from "./encrypt-pdf";

/**
 * The same one-page file (text, a filled form field, a title), locked by qpdf in each way the standard allows. The
 * user's password is "reader", the owner's "owner-pass"; aes-256-unicode takes "пароль" for both, and
 * aes-256-owner-only has an empty user password (it opens without one) and forbids printing.
 */
function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(fileURLToPath(new URL(`./fixtures/${name}.pdf`, import.meta.url))));
}

/** What pdf.js makes of the file with no password at all: it must open as a plain file. */
async function readPlain(bytes: Uint8Array) {
  const document = await getDocument({ data: bytes.slice(), useSystemFonts: false, isEvalSupported: false }).promise;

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

const PLAIN_CONTENT = { text: "Hello, reader", fieldValue: "Acme Ltd", title: "Quarterly report" };

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error,
  );
}

describe("decryptWithPassword", () => {
  const LOCKED_LIST = ["rc4-40", "rc4-128", "aes-128", "aes-128-object-streams", "aes-256-r5", "aes-256-object-streams"];

  it.each(LOCKED_LIST)("opens %s with the user's password, as a plain file with all it had", async (name) => {
    expect(await readPlain(await decryptWithPassword(fixture(name), "reader"))).toEqual(PLAIN_CONTENT);
  });

  it.each(LOCKED_LIST)("opens %s with the owner's password too", async (name) => {
    expect(await readPlain(await decryptWithPassword(fixture(name), "owner-pass"))).toEqual(PLAIN_CONTENT);
  });

  it.each(LOCKED_LIST)("refuses %s with a wrong password", async (name) => {
    expect(await failureOf(decryptWithPassword(fixture(name), "wrong"))).toMatchObject({ fault: { code: "password-incorrect" } });
  });

  it("takes a password beyond ASCII, as UTF-8 the way revision 6 asks", async () => {
    expect(await readPlain(await decryptWithPassword(fixture("aes-256-unicode"), "пароль"))).toEqual(PLAIN_CONTENT);
  });

  it("opens a file locked only by its owner with an empty password, as viewers open it without asking", async () => {
    expect(await readPlain(await decryptWithPassword(fixture("aes-256-owner-only"), ""))).toEqual(PLAIN_CONTENT);
  });

  it("opens what the editor itself locked", async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);

    document.addPage([400, 400]).drawText("Locked here", { x: 40, y: 340, size: 16, font });

    const locked = await encryptWithPassword(await document.save(), "open sesame");

    expect(await readPlain(await decryptWithPassword(locked, "open sesame"))).toMatchObject({ text: "Locked here" });
  });

  it("gives back a file with no lock as it is", async () => {
    const plain = await (await PDFDocument.create()).save();

    expect(await decryptWithPassword(plain, "anything")).toBe(plain);
  });

  it("tells a file that may be locked from one that is not, without parsing either", async () => {
    expect(mayBeLocked(fixture("aes-256-object-streams"))).toBe(true);
    expect(mayBeLocked(fixture("rc4-40"))).toBe(true);
    expect(mayBeLocked(await (await PDFDocument.create()).save())).toBe(false);
  });
});
