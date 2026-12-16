import { rankExamples } from '../matcher/examples';
import { CORE_ILLUSTRATIONS, SPECIALTY_ILLUSTRATIONS } from './syllabus-illustrations';
import { RULEBOOKS } from './index';

describe('RCPCH illustrations', () => {
  it('has examples for every learning outcome', () => {
    const counts = (r: Record<number, string[]>) => Array.from({ length: 11 }, (_, i) => r[i + 1]?.length ?? 0);
    expect(counts(CORE_ILLUSTRATIONS)).toEqual([6, 11, 9, 18, 11, 8, 6, 7, 14, 9, 10]);
    expect(counts(SPECIALTY_ILLUSTRATIONS)).toEqual([7, 8, 6, 6, 8, 5, 5, 5, 8, 8, 7]);
  });

  it('has no page furniture or headings in the examples', () => {
    for (const r of [CORE_ILLUSTRATIONS, SPECIALTY_ILLUSTRATIONS]) {
      for (const t of Object.values(r).flat()) {
        expect(t).not.toMatch(/Curriculum Learning Outcome|Key Capabilities|Professional Skills|Voice Bank|^\d+\.\s/);
        expect(t.length).toBeGreaterThan(40);
      }
    }
  });

  it('is attached to every rulebook domain', () => {
    for (const rb of RULEBOOKS) {
      for (const d of rb.domains) expect(d.illustrations?.length).toBeGreaterThan(0);
    }
  });

  it('puts the examples closest to a capability first', () => {
    const lp = CORE_ILLUSTRATIONS[3];
    const top = rankExamples('Performs a lumbar puncture.', lp)[0];
    expect(top.text.toLowerCase()).toContain('lumbar puncture');
    expect(rankExamples('x', lp)).toHaveLength(lp.length);
  });
});
