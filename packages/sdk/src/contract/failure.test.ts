import { expectTypeOf, it } from "vitest";
import type { DocumentFaultCode, EngineDegradationCode, EngineFailureReason, MessagesFaultCode } from "./failure";

it("gives each cause its own code: the core, the engines and the texts share none, so the host can group by code", () => {
  expectTypeOf<Extract<DocumentFaultCode, EngineFailureReason | EngineDegradationCode | MessagesFaultCode>>().toBeNever();
  expectTypeOf<Extract<EngineFailureReason, EngineDegradationCode | MessagesFaultCode>>().toBeNever();
  expectTypeOf<Extract<EngineDegradationCode, MessagesFaultCode>>().toBeNever();
});
