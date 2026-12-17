/** One step of a path in absolute coordinates, the steps PDFium draws: arcs and quadratics become cubics. */
export type PathSegment =
  | { kind: "move"; x: number; y: number }
  | { kind: "line"; x: number; y: number }
  | { kind: "cubic"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { kind: "close" };

const COMMAND_ARGUMENT_COUNT: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

function tokenise(pathData: string): (string | number)[] {
  const tokenList: (string | number)[] = [];
  const pattern = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;

  for (const match of pathData.matchAll(pattern)) {
    tokenList.push(match[1] ?? Number(match[2]));
  }

  return tokenList;
}

/** An SVG arc as cubic Béziers of at most a quarter turn each (SVG 1.1 implementation notes, F.6.5). */
function arcToCubics(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  angle: number,
  largeArc: boolean,
  sweep: boolean,
  x2: number,
  y2: number,
): PathSegment[] {
  if (rxIn === 0 || ryIn === 0 || (x1 === x2 && y1 === y2)) return [{ kind: "line", x: x2, y: y2 }];

  const phi = (angle * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);

  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }

  const numerator = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const denominator = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const factor = (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, numerator / denominator));
  const cxp = (factor * rx * y1p) / ry;
  const cyp = (-factor * ry * x1p) / rx;
  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;
  const angleBetween = (ux: number, uy: number, vx: number, vy: number) =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const theta1 = angleBetween(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angleBetween((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);

  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;

  const pieceCount = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / pieceCount;
  const k = (4 / 3) * Math.tan(step / 4);
  const point = (t: number) => ({
    x: cx + rx * Math.cos(t) * cosPhi - ry * Math.sin(t) * sinPhi,
    y: cy + rx * Math.cos(t) * sinPhi + ry * Math.sin(t) * cosPhi,
  });
  const derivative = (t: number) => ({
    x: -rx * Math.sin(t) * cosPhi - ry * Math.cos(t) * sinPhi,
    y: -rx * Math.sin(t) * sinPhi + ry * Math.cos(t) * cosPhi,
  });
  const segmentList: PathSegment[] = [];

  for (let index = 0; index < pieceCount; index += 1) {
    const from = theta1 + index * step;
    const to = from + step;
    const start = point(from);
    const end = index === pieceCount - 1 ? { x: x2, y: y2 } : point(to);
    const startTangent = derivative(from);
    const endTangent = derivative(to);

    segmentList.push({
      kind: "cubic",
      x1: start.x + k * startTangent.x,
      y1: start.y + k * startTangent.y,
      x2: end.x - k * endTangent.x,
      y2: end.y - k * endTangent.y,
      x: end.x,
      y: end.y,
    });
  }

  return segmentList;
}

/** SVG path data as absolute moves, lines, cubics and closes. Throws on data it cannot read. */
export function parseSvgPath(pathData: string): PathSegment[] {
  const tokenList = tokenise(pathData);
  const segmentList: PathSegment[] = [];
  let index = 0;
  let command = "";
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // The last control point, for S and T, which mirror it.
  let lastCubic: { x: number; y: number } | null = null;
  let lastQuad: { x: number; y: number } | null = null;

  const next = (): number => {
    const token = tokenList[index++];

    if (typeof token !== "number") throw new Error(`svg path: number expected in "${pathData}"`);

    return token;
  };

  while (index < tokenList.length) {
    const token = tokenList[index];

    if (typeof token === "string") {
      command = token;
      index += 1;
    } else if (command === "") {
      throw new Error(`svg path: no command before a number in "${pathData}"`);
    }

    const lower = command.toLowerCase();
    const relative = command !== command.toUpperCase();
    const ox = relative ? x : 0;
    const oy = relative ? y : 0;

    if (COMMAND_ARGUMENT_COUNT[lower] === undefined) throw new Error(`svg path: unknown command ${command}`);

    const isCubic = lower === "c" || lower === "s";
    const isQuad = lower === "q" || lower === "t";

    switch (lower) {
      case "m": {
        x = ox + next();
        y = oy + next();
        startX = x;
        startY = y;
        segmentList.push({ kind: "move", x, y });
        // Pairs after a move are lines.
        command = relative ? "l" : "L";
        break;
      }
      case "l":
        x = ox + next();
        y = oy + next();
        segmentList.push({ kind: "line", x, y });
        break;
      case "h":
        x = ox + next();
        segmentList.push({ kind: "line", x, y });
        break;
      case "v":
        y = oy + next();
        segmentList.push({ kind: "line", x, y });
        break;
      case "c":
      case "s": {
        const first: { x: number; y: number } =
          lower === "c"
            ? { x: ox + next(), y: oy + next() }
            : lastCubic === null
              ? { x, y }
              : { x: 2 * x - lastCubic.x, y: 2 * y - lastCubic.y };
        const second = { x: ox + next(), y: oy + next() };

        x = ox + next();
        y = oy + next();
        segmentList.push({ kind: "cubic", x1: first.x, y1: first.y, x2: second.x, y2: second.y, x, y });
        lastCubic = second;
        break;
      }
      case "q":
      case "t": {
        const control: { x: number; y: number } =
          lower === "q"
            ? { x: ox + next(), y: oy + next() }
            : lastQuad === null
              ? { x, y }
              : { x: 2 * x - lastQuad.x, y: 2 * y - lastQuad.y };
        const fromX = x;
        const fromY = y;

        x = ox + next();
        y = oy + next();
        segmentList.push({
          kind: "cubic",
          x1: fromX + (2 / 3) * (control.x - fromX),
          y1: fromY + (2 / 3) * (control.y - fromY),
          x2: x + (2 / 3) * (control.x - x),
          y2: y + (2 / 3) * (control.y - y),
          x,
          y,
        });
        lastQuad = control;
        break;
      }
      case "a": {
        const rx = next();
        const ry = next();
        const angle = next();
        const largeArc = next() !== 0;
        const sweep = next() !== 0;
        const toX = ox + next();
        const toY = oy + next();

        segmentList.push(...arcToCubics(x, y, rx, ry, angle, largeArc, sweep, toX, toY));
        x = toX;
        y = toY;
        break;
      }
      case "z":
        segmentList.push({ kind: "close" });
        x = startX;
        y = startY;
        break;
    }

    if (!isCubic) lastCubic = null;
    if (!isQuad) lastQuad = null;
  }

  return segmentList;
}
