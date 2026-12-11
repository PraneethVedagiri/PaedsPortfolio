import type { Rulebook } from '../rules/types';
import type { CoverageReport, GapReport } from './gapCheck';
import { STATUS_LABELS } from './gapCheck';

// Workflow 1: a gap summary the trainee can paste into Claude or anywhere else.
// It holds only capability codes and their RCPCH wording, requirement names from the
// rulebook, statuses and counts. No case details, names, locations or dates. Every line is checked against
// a fixed allow-list of shapes before it is returned, so nothing else can slip in.

const ALLOWED_LINE_SHAPES: RegExp[] = [
  /^Paediatric portfolio gap summary \(ST[1-7], rulebook \d{4}\/\d{2}\)$/,
  /^$/,
  /^Requirements not yet met:$/,
  /^Key capabilities with no evidence:$/,
  /^- None$/,
];

export function buildGapSummary(
  grade: string,
  rulebook: Rulebook,
  report: GapReport,
  coverage: CoverageReport,
): string {
  const lines: string[] = [];
  lines.push(`Paediatric portfolio gap summary (${grade}, rulebook ${rulebook.trainingYear})`);
  lines.push('');
  lines.push('Requirements not yet met:');
  const gaps = report.results.filter((r) => r.status === 'behind' || r.status === 'missing' || r.status === 'onTrack');
  if (gaps.length === 0) lines.push('- None');
  for (const r of gaps) {
    const count = r.countText && /^\d+ of \d+( responses)?$/.test(r.countText) ? `, ${r.countText}` : '';
    lines.push(`- ${r.requirement.label}: ${STATUS_LABELS[r.status]}${count}`);
  }
  lines.push('');
  lines.push('Key capabilities with no evidence:');
  const zeros = coverage.domains.flatMap((d) =>
    d.capabilities.filter((c) => c.events.length === 0).map((c) => capabilityLine(c.key, c.text)),
  );
  if (zeros.length === 0) lines.push('- None');
  lines.push(...zeros);
  assertSafeSummary(lines, rulebook);
  return lines.join('\n');
}

function capabilityLine(code: string, text: string): string {
  return `- ${code}: 0 items. ${text}`;
}

/** Every capability line the rulebook could produce, wording copied from the syllabus. */
function knownCapabilityLines(rulebook: Rulebook): Set<string> {
  return new Set(
    rulebook.domains.flatMap((d) => d.keyCapabilities.map((k) => capabilityLine(`DO${d.number} CLO${d.number} KC${k.kc}`, k.text))),
  );
}

const STATUS_PART = /^: (Behind|Missing|On track|Can't tell)(, [0-9]+ of [0-9]+( responses)?)?$/;

/** A requirement line must start with a label from the rulebook, then a status and count. */
function isRequirementLine(line: string, rulebook: Rulebook): boolean {
  return rulebook.requirements.some(
    (r) => line.startsWith(`- ${r.label}`) && STATUS_PART.test(line.slice(r.label.length + 2)),
  );
}

/** Throws if any line is not one of the allowed shapes. */
export function assertSafeSummary(lines: string[], rulebook: Rulebook): void {
  const capabilityLines = knownCapabilityLines(rulebook);
  for (const line of lines) {
    if (capabilityLines.has(line)) continue;
    if (!ALLOWED_LINE_SHAPES.some((re) => re.test(line)) && !isRequirementLine(line, rulebook)) {
      throw new Error(`Gap summary blocked: unexpected content in line "${line.slice(0, 40)}"`);
    }
  }
}
