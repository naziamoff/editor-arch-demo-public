import type { EditorErrorReport } from "@editor/sdk/editor";

const BADGE_COLOR_BY_SEVERITY: Record<EditorErrorReport["severity"], string> = {
  fatal: "#7f1d1d",
  error: "#dc2626",
  warning: "#d97706",
};

const badge = (color: string) =>
  `background:${color};color:#fff;border-radius:3px;padding:1px 6px;font-weight:600`;
const RESET = "color:inherit;font-weight:600";
const MUTED = "color:#6b7280;font-weight:normal";

function formatFacts(facts: Record<string, unknown>): string {
  return Object.entries(facts)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(", ");
}

/**
 * Prints an editor report to the devtools console as one group: what failed and why in the header, the chain of
 * causes and the breadcrumbs as tables, then the report itself and its error, both expandable, with clickable
 * stacks. A real host does this only in development; in production it sends the report to its monitoring.
 */
export function printReport(report: EditorErrorReport): void {
  console.group(
    `%c${report.severity}%c editor · ${report.operation} → ${report.code}`,
    badge(BADGE_COLOR_BY_SEVERITY[report.severity]),
    RESET,
  );
  console.log(
    `%c${report.message}`,
    MUTED,
    { repeated: report.repeated, editor: report.editor.version, document: report.document },
  );

  console.log("%cЛанцюжок причин, від дії до кореня:", RESET);
  console.table(
    report.chain.map((frame) =>
      frame.origin === "ours"
        ? { шар: frame.layer, код: frame.code, факти: formatFacts(frame.facts), "що сказав": "" }
        : { шар: "чуже", код: frame.code, факти: "", "що сказав": frame.message },
    ),
  );

  if (report.breadcrumbs.length > 0) {
    console.log("%cДо збою:", RESET);
    console.table(
      report.breadcrumbs.map(({ operation, ok, code, facts, msSinceMount }) => ({
        операція: operation,
        результат: ok ? "ok" : `✗ ${code ?? ""}`,
        факти: formatFacts(facts),
        "мс від монтування": msSinceMount,
      })),
    );
  }

  console.log("%cзвіт:", MUTED, report);
  console.groupCollapsed("%cстеки (report.error, як його побачить Sentry)", MUTED);
  console.error(report.error);
  console.groupEnd();
  console.groupEnd();
}
