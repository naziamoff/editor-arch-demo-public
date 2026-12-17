import { expect, it } from "vitest";
import { faultOf } from "@editor/engine-contract/fault";
import { DEFAULT_MESSAGES, loadMessages } from "./load-messages";
import { EDITOR_LOCALE_LIST } from "./locales";

it("gives the source texts for the source language", async () => {
  await expect(loadMessages("en")).resolves.toBe(DEFAULT_MESSAGES);
});

it("loads a translation over the source texts", async () => {
  const messages = await loadMessages("uk");

  expect(messages.history.undo).toBe("Скасувати");
  expect(Object.keys(messages)).toEqual(Object.keys(DEFAULT_MESSAGES));
});

it("loads every language the editor lists", async () => {
  for (const locale of EDITOR_LOCALE_LIST) await expect(loadMessages(locale)).resolves.toBeDefined();
});

it("rejects a language it has no texts in, with a code the host can group by", async () => {
  const error = await loadMessages("xx").catch((reason: unknown) => reason);

  expect(faultOf(error)).toEqual({ layer: "editor", code: "locale-unsupported", facts: { locale: "xx" } });
});
