import { chromium } from "playwright";

const baseUrl = process.env.BASE_URL ?? "http://localhost:5178";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const logList = [];

page.on("console", (message) => logList.push(`[${message.type()}] ${message.text()}`));
page.on("pageerror", (error) => logList.push(`[pageerror] ${error.message}`));

await page.goto(baseUrl);
await page.click("#mount");
await page.waitForTimeout(2000);

const canvasCount = await page.locator("canvas").count();
const objectCountBefore = await page.locator("[data-object-id]").count();
console.log(`canvases=${canvasCount} objects(before)=${objectCountBefore}`);

await page.click('button[aria-label="Додати текст"]');
await page.waitForTimeout(100);

const sheet = page.locator("[data-layer=add-text]").first();
const sheetBox = await sheet.boundingBox();
await page.mouse.click(sheetBox.x + 80, sheetBox.y + 80);
await page.waitForTimeout(100);
await page.keyboard.type("hello");
await page.keyboard.press("Enter");
await page.waitForTimeout(2500);

const objectCountAfter = await page.locator("[data-object-id]").count();
console.log(`objects(after)=${objectCountAfter}`);

await page.click('button[aria-label="Додати текст"]');
await page.waitForTimeout(200);

const page1Targets = await page.locator('[data-page-id="page-1"] [data-object-id]').all();
const addedTarget = page1Targets[page1Targets.length - 1];
const addedBox = addedTarget ? await addedTarget.boundingBox() : null;
console.log("added target box:", addedBox);

if (addedBox) {
  await page.mouse.click(addedBox.x + addedBox.width / 2, addedBox.y + addedBox.height / 2);
  await page.waitForTimeout(600);
  const inputCount = await page.locator("input:focus").count();
  const inputValue = inputCount > 0 ? await page.locator("input:focus").inputValue() : null;
  console.log(`focused inputs=${inputCount} value=${JSON.stringify(inputValue)}`);
}

console.log("--- console log ---");
for (const line of logList) console.log(line);

await browser.close();
