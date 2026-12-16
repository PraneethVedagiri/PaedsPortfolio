// Made-up write-ups only.
import { describe, expect, it } from 'vitest';
import { RULEBOOK_2026_27 } from '../rules/rulebook-2026-27';
import { learn, recommended, suggest } from './matcher';

const rb = RULEBOOK_2026_27;
const RESUS = ['DO4 CLO4 KC2', 'DO3 CLO3 KC2'];

describe('keyword matcher', () => {
  it('a blue call where the trainee led an A to E assessment puts resuscitation in the top 3', () => {
    const s = suggest(rb, 'Attended a blue call on the ward and led the A to E assessment while the team prepared fluids.');
    expect(s.slice(0, 3).some((x) => RESUS.includes(x.code))).toBe(true);
    expect(s[0].matched).toEqual(expect.arrayContaining(['blue call']));
  });

  it('safeguarding write-ups point to domain 9', () => {
    const s = suggest(rb, 'Unexplained bruising in a non-mobile infant; discussed with social care and arranged a skeletal survey.');
    expect(s.slice(0, 3).every((x) => x.domain === 9)).toBe(true);
  });

  it('shows up to 5 and recommends at most 3 from at most 2 domains', () => {
    const s = suggest(rb, 'Taught medical students about asthma management, ran an audit of discharge letters and led handover.');
    expect(s.length).toBeLessThanOrEqual(5);
    const rec = recommended(s);
    expect(rec.length).toBeLessThanOrEqual(3);
    expect(new Set(rec.map((r) => r.domain)).size).toBeLessThanOrEqual(2);
  });

  it('learns from confirmed links, on this device', () => {
    const text = 'Wrote a gastrostomy care plan with the community team.';
    const before = suggest(rb, text, { limit: 99 }).find((x) => x.code === 'DO5 CLO5 KC4')?.score ?? 0;
    const learning = learn({}, text, ['DO5 CLO5 KC4']);
    const after = suggest(rb, text, { learning, limit: 99 }).find((x) => x.code === 'DO5 CLO5 KC4')!.score;
    expect(after).toBeGreaterThan(before);
  });

  it('ignores redaction labels', () => {
    expect(suggest(rb, '[NAME] [PLACE] [DATE] [date] [number] [contact]')).toEqual([]);
  });
});
