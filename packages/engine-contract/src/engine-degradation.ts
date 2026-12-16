/**
 * Something the engine did as asked, but worse than asked: the change is in the file, and the user may see the
 * difference. Not a failure, so nothing is thrown; the engine tells whoever opened it, and the host gets it as an
 * event once the change it came with is accepted. Its facts are the same kind a failure carries: never the
 * document's text.
 */
export type EngineDegradation =
  /** Letters the run's own font lacks were set in a standard face: `font` the run's face, `fallback` the one used. */
  {
    code: "font-fallback";
    facts: { engine: string; font: string; fallback: string; scripts: string; pageIndex: number };
  };

export type EngineDegradationCode = EngineDegradation["code"];
