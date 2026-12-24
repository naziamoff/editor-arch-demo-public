import { readFile } from "node:fs/promises";
import { test as base, expect, type Locator, type Page } from "@playwright/test";

/** The host page as a person uses it: pick a file, mount the editor, take the export. */
export class HostPage {
  readonly container: Locator;
  readonly pages: Locator;

  constructor(readonly page: Page) {
    this.container = page.locator("#editor-container");
    this.pages = this.container.locator("[data-page-id]");
  }

  pageById(pageId: string): Locator {
    return this.container.locator(`[data-page-id="${pageId}"]`);
  }

  /** The objects that lie on a page: its text and marks. */
  objectsOn(pageId: string): Locator {
    return this.pageById(pageId).locator("[data-object-id]");
  }

  /** Something the editor told the host, as the host's journal shows it under the host's own event name. */
  event(name: string): Locator {
    return this.page.locator('#log [data-kind="analytics"]').filter({ hasText: name });
  }

  /** Opens the host with the editor in English: the labels the tests look for are translated. */
  async open(): Promise<void> {
    await this.page.goto("/");
    await this.page.locator("#locale").selectOption("en");
  }

  async mount(): Promise<void> {
    await this.page.locator("#mount").click();
  }

  /** Takes a path, or a file made in the test. */
  async mountWithFile(file: string | { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    await this.page.locator("#file-input").setInputFiles(file);
    await this.mount();
  }

  async expectPagesPainted(pageCount: number): Promise<void> {
    await expect(this.pages).toHaveCount(pageCount);
    await expect(this.pages.locator("[data-painted-revision]")).toHaveCount(pageCount);
  }

  /** While the editor is mounted the host's panel is folded away behind a toggle. */
  async openPanel(): Promise<void> {
    await this.page.locator("#panel-toggle").click();
  }

  /** Exports through the host's button and reads the file the browser downloaded. */
  async exportFile(): Promise<Uint8Array> {
    await this.openPanel();

    const downloadPromise = this.page.waitForEvent("download");

    await this.page.locator("#export").click();

    return new Uint8Array(await readFile(await (await downloadPromise).path()));
  }
}

/** Every test gets the host page open, and fails if the page throws or logs an error at any point. */
export const test = base.extend<{ host: HostPage }>({
  host: async ({ page }, use) => {
    const errorList: string[] = [];

    page.on("pageerror", (error) => errorList.push(`pageerror: ${error.stack ?? error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errorList.push(`console.error: ${message.text()}`);
    });
    // The host's web font is the only thing it takes from the network: without it a run does not depend on Google.
    await page.route("https://fonts.googleapis.com/**", (route) => route.fulfill({ contentType: "text/css", body: "" }));

    const host = new HostPage(page);

    await host.open();
    await use(host);

    expect(errorList, "errors in the browser during the test").toEqual([]);
  },
});

export { expect };
