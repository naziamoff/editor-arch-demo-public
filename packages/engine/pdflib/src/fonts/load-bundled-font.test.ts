import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFontBytes } from "./load-bundled-font";

/** A `fetch` that never answers, and rejects only when its request is aborted, as the browser's does. */
function hangingFetch(_url: string, { signal }: RequestInit = {}): Promise<Response> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason));
  });
}

describe("fetchFontBytes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gives up on a font that does not arrive in time, with an error naming the font", async () => {
    vi.stubGlobal("fetch", vi.fn(hangingFetch));

    await expect(fetchFontBytes("/fonts/Arimo.ttf", "Arimo.ttf", 20)).rejects.toThrow("Arimo.ttf did not load within 20 ms");
  });

  it("returns the bytes of a font that arrives in time", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))));

    await expect(fetchFontBytes("/fonts/Arimo.ttf", "Arimo.ttf", 1_000)).resolves.toEqual(new Uint8Array([1, 2, 3]));
  });

  it("reports a failed response with its status", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404, statusText: "Not Found" })));

    await expect(fetchFontBytes("/fonts/Arimo.ttf", "Arimo.ttf")).rejects.toThrow("Arimo.ttf: 404 Not Found");
  });
});
