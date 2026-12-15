import { expectTypeOf, it } from "vitest";
import type { DocumentFaultCode, EngineDegradationCode, EngineFailureReason } from "./failure";

it("gives each cause its own code: the core and the engines share none, so the host can group by code", () => {
  expectTypeOf<Extract<DocumentFaultCode, EngineFailureReason | EngineDegradationCode>>().toBeNever();
  expectTypeOf<Extract<EngineFailureReason, EngineDegradationCode>>().toBeNever();
});
