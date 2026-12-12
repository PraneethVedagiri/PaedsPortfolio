// Orders a domain's RCPCH example scenarios by how closely they relate to one key
// capability, using the same word stems as the keyword matcher. RCPCH gives examples per
// learning outcome, so this is only an ordering: every example in the domain is kept.

import { tokens } from './matcher';

export function rankExamples(capabilityText: string, examples: string[]): { text: string; score: number }[] {
  const cap = new Set(tokens(capabilityText).map((t) => t.stem));
  return examples
    .map((text, i) => {
      const stems = new Set(tokens(text).map((t) => t.stem));
      let score = 0;
      for (const s of stems) if (cap.has(s)) score++;
      return { text, score, i };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ text, score }) => ({ text, score }));
}
