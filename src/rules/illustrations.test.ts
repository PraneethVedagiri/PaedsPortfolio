import {
  CORE_ILLUSTRATION_KCS,
  SPECIALTY_ILLUSTRATION_KCS,
  examplesForCapability,
} from './syllabus-illustration-map';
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

  it('maps every example to capabilities that exist in its domain', () => {
    for (const rb of RULEBOOKS) {
      for (const [domains, map] of [
        [rb.domains, CORE_ILLUSTRATION_KCS],
        [rb.specialtyDomains, SPECIALTY_ILLUSTRATION_KCS],
      ] as const) {
        for (const d of domains) {
          const kcs = map[d.number];
          expect(kcs, `domain ${d.number}`).toHaveLength(d.illustrations?.length ?? 0);
          const valid = new Set(d.keyCapabilities.map((k) => k.kc));
          for (const list of kcs) for (const kc of list) expect(valid.has(kc), `domain ${d.number} KC${kc}`).toBe(true);
        }
      }
    }
  });

  it('shows only the examples that reflect a capability', () => {
    const ex = (domain: number, kc: number) =>
      examplesForCapability(CORE_ILLUSTRATIONS[domain], CORE_ILLUSTRATION_KCS[domain], kc);
    // Procedures: the lumbar puncture example sits under KC3, not under newborn airway (KC6).
    expect(ex(3, 3).matched.some((t) => t.includes('lumbar puncture'))).toBe(true);
    expect(ex(3, 6).matched.some((t) => t.includes('lumbar puncture'))).toBe(false);
    expect(ex(3, 6).matched[0]).toContain('inflation breaths');
    // Duty of Candour: the paracetamol error is there, the substance misuse case is not.
    expect(ex(7, 6).matched.some((t) => t.includes('paracetamol'))).toBe(true);
    expect(ex(7, 6).matched.some((t) => t.includes('diazepam'))).toBe(false);
    // Anaphylaxis has no RCPCH example; the rest of the domain is still offered.
    expect(ex(4, 5).matched).toHaveLength(0);
    expect(ex(4, 5).others).toHaveLength(CORE_ILLUSTRATIONS[4].length);
    // Nothing is lost: matched and others together are the whole domain.
    const e = ex(2, 4);
    expect(e.matched.length + e.others.length).toBe(CORE_ILLUSTRATIONS[2].length);
  });
});
