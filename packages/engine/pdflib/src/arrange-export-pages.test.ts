import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFRef, degrees } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { FillRectPaint, TextFormField } from "@editor/engine-contract/document-writer";
import { readPageContent } from "./content-stream-io";
import { openPdflibWriter } from "./create-pdflib-writer";

// Pages told apart by their width: page N is N × 100 wide.
const PAGE_WIDTH_LIST = [100, 200, 300];

async function threePageBytes(edit?: (document: PDFDocument) => void): Promise<Uint8Array> {
  const document = await PDFDocument.create();

  PAGE_WIDTH_LIST.forEach((width) => document.addPage([width, 400]));
  edit?.(document);

  return document.save();
}

async function exportedPages(bytes: Uint8Array) {
  const document = await PDFDocument.load(bytes);

  return { document, pageList: document.getPages() };
}

const yellowBox: FillRectPaint = { kind: "fill-rect", x: 10, y: 10, width: 40, height: 20, color: { r: 1, g: 1, b: 0 }, opacity: 1 };
const nameField: TextFormField = { kind: "text", name: "Name", x: 10, y: 40, width: 60, height: 20, required: false, fontSize: null, hint: "", multiline: false, value: "" };

describe("pages on export", () => {
  it("come in the given order, the ones left out dropped, each with what was painted on it", async () => {
    const writer = await openPdflibWriter({ bytes: await threePageBytes() });
    const { pageList } = await exportedPages(
      await writer.save({ "page-2": [yellowBox] }, {}, [
        { pageId: "page-3", turn: 0 },
        { pageId: "page-2", turn: 0 },
      ]),
    );

    expect(pageList.map((page) => page.getWidth())).toEqual([300, 200]);
    expect(new TextDecoder("latin1").decode(readPageContent(pageList[1]!))).toContain("1 1 0 rg");
    expect(new TextDecoder("latin1").decode(readPageContent(pageList[0]!))).not.toContain("1 1 0 rg");
  });

  it("are turned as asked, and stay as the file has them when no page list is given", async () => {
    const bytes = await threePageBytes((document) => document.getPage(2).setRotation(degrees(180)));
    const writer = await openPdflibWriter({ bytes });
    const turned = await exportedPages(
      await writer.save({}, {}, [
        { pageId: "page-1", turn: 90 },
        { pageId: "page-2", turn: 0 },
        { pageId: "page-3", turn: 270 },
      ]),
    );
    const untouched = await exportedPages(await writer.save({}, {}));

    expect(turned.pageList.map((page) => page.getRotation().angle)).toEqual([90, 0, 270]);
    expect(untouched.pageList.map((page) => page.getRotation().angle)).toEqual([0, 0, 180]);
  });

  it("keep an added field's widget on its page after the page moves", async () => {
    const writer = await openPdflibWriter({ bytes: await threePageBytes() });
    const { document, pageList } = await exportedPages(
      await writer.save({}, { "page-3": [nameField] }, [
        { pageId: "page-3", turn: 90 },
        { pageId: "page-1", turn: 0 },
      ]),
    );
    const [widget] = document.getForm().getTextField("Name").acroField.getWidgets();

    expect(widget?.P()).toBe(pageList[0]?.ref);
    expect(pageList[0]?.node.Annots()?.size()).toBe(1);
  });

  it("take out of the form the file's own fields that lived only on a dropped page", async () => {
    const bytes = await threePageBytes((document) => {
      const form = document.getForm();

      form.createTextField("Kept").addToPage(document.getPage(0), { x: 10, y: 10, width: 50, height: 20 });
      form.createTextField("Dropped").addToPage(document.getPage(1), { x: 10, y: 10, width: 50, height: 20 });
    });
    const writer = await openPdflibWriter({ bytes });
    const { document } = await exportedPages(
      await writer.save({}, {}, [
        { pageId: "page-1", turn: 0 },
        { pageId: "page-3", turn: 0 },
      ]),
    );

    expect(document.getForm().getFields().map((field) => field.getName())).toEqual(["Kept"]);
  });

  it("keep what they inherited from a page tree node the new tree no longer has", async () => {
    // Pages 2 and 3 under a node of their own, which gives them their box and their turn.
    const bytes = await threePageBytes((document) => {
      const rootRef = document.catalog.get(PDFName.of("Pages")) as PDFRef;
      const [firstRef, secondRef, thirdRef] = document.getPages().map((page) => page.ref);
      const nodeRef = document.context.register(
        document.context.obj({ Type: "Pages", Parent: rootRef, Kids: [secondRef, thirdRef], Count: 2, MediaBox: [0, 0, 500, 400], Rotate: 90 }),
      );

      for (const page of document.getPages().slice(1)) {
        page.node.delete(PDFName.of("MediaBox"));
        page.node.setParent(nodeRef);
      }

      const root = document.catalog.Pages();

      root.set(PDFName.of("Kids"), document.context.obj([firstRef, nodeRef]) as PDFArray);
      root.set(PDFName.of("Count"), PDFNumber.of(3));
    });
    const writer = await openPdflibWriter({ bytes });
    const { pageList } = await exportedPages(
      await writer.save({}, {}, [
        { pageId: "page-3", turn: 90 },
        { pageId: "page-1", turn: 0 },
      ]),
    );

    expect(pageList.map((page) => [page.getWidth(), page.getRotation().angle])).toEqual([
      [500, 90],
      [100, 0],
    ]);
  });

  it("refuse a page the file does not have", async () => {
    const writer = await openPdflibWriter({ bytes: await threePageBytes() });

    await expect(writer.save({}, {}, [{ pageId: "page-4", turn: 0 }])).rejects.toMatchObject({
      fault: { layer: "engine", code: "page-not-found" },
    });
  });
});
