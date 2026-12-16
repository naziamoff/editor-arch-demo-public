import { expectTypeOf, it } from "vitest";
import type { DocumentFaultCode, EngineFailureReason } from "./failure";

it("gives each cause its own code: the core and the engines share none, so the host can group by code", () => {
  expectTypeOf<Extract<DocumentFaultCode, EngineFailureReason>>().toBeNever();
});
