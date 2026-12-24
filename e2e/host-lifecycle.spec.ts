import { SAMPLE_PDF_PATH } from "./fixture-files";
import { expect, test } from "./host-page";

const PAGE_COUNT = 3;

test("the host gets the editor's events, an empty container after unmount, and a working editor on the next mount", async ({ host }) => {
  await expect(host.container).toBeEmpty();

  await host.mountWithFile(SAMPLE_PDF_PATH);
  await host.expectPagesPainted(PAGE_COUNT);
  await expect(host.event("pdf_opened")).toHaveCount(1);
  await expect(host.event("pdf_first_paint")).toHaveCount(1);

  await host.openPanel();
  await host.page.locator("#unmount").click();
  await expect(host.container).toBeEmpty();

  await host.mount();
  await host.expectPagesPainted(PAGE_COUNT);
  await expect(host.event("pdf_opened")).toHaveCount(2);
  await expect(host.event("pdf_first_paint")).toHaveCount(2);
});
