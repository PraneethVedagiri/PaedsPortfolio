import { describe, expect, it } from 'vitest';
import { RULEBOOK_2026_27 } from '../rules/rulebook-2026-27';
import { course, event, settings } from '../test/fixtures';
import { capabilityCoverage, runGapCheck, type GapReport } from './gapCheck';
import { GRADES, type PortfolioRecord, type Settings } from './types';

const rb = RULEBOOK_2026_27;
const run = (s: Settings, records: PortfolioRecord[], today: string) => runGapCheck(rb, s, records, today);
const result = (report: GapReport, id: string) => {
  const r = report.results.find((x) => x.requirement.id === id);
  if (!r) throw new Error(`no requirement ${id}`);
  return r;
};

describe('acceptance tests from the spec', () => {
  it('ST2 at 100% with a closed MSF (8 responses), a Safeguarding CbD and an ESTR shows those three as Done', () => {
    const report = run(
      settings(),
      [
        event({ type: 'MSF', msf: { closed: true, responses: 8, compositionOk: 'unknown' } }),
        event({ type: 'SAFEGUARDING_CBD' }),
        event({ type: 'ESTR' }),
      ],
      '2026-12-11',
    );
    expect(result(report, 'msf').status).toBe('done');
    expect(result(report, 'safeguarding-cbd').status).toBe('done');
    expect(result(report, 'estr').status).toBe('done');
  });

  it('ST2 at 80% LTFT, six months in, no MSF, ARCP 5 months away: MSF is On track', () => {
    const s = settings({ ltftPercent: 80, gradeStartDate: '2026-02-01', nextArcpDate: '2027-01-01' });
    const report = run(s, [], '2026-08-01');
    expect(report.usedYears).toBeCloseTo(0.4, 1);
    expect(result(report, 'msf').status).toBe('onTrack');
  });

  it('the same trainee 7 weeks before ARCP with no MSF shows MSF as Missing', () => {
    const s = settings({ ltftPercent: 80, gradeStartDate: '2026-02-01', nextArcpDate: '2027-01-01' });
    const report = run(s, [], '2026-11-13');
    expect(result(report, 'msf').status).toBe('missing');
  });

  it('an MSF with 5 responses shows as Behind with "5 of 7 responses"', () => {
    const report = run(
      settings(),
      [event({ type: 'MSF', msf: { closed: true, responses: 5, compositionOk: 'yes' } })],
      '2026-12-11',
    );
    const r = result(report, 'msf');
    expect(r.status).toBe('behind');
    expect(r.countText).toBe('5 of 7 responses');
  });

  it('Mini-CEX and CbD never appear as gaps at any grade', () => {
    for (const grade of GRADES) {
      const report = run(settings({ grade }), [], '2027-06-10');
      expect(result(report, 'mini-cex').status).toBe('notNeeded');
      expect(result(report, 'cbd').status).toBe('notNeeded');
    }
  });

  it('an ST1 with no lumbar puncture DOPS shows it as a gap, needed before tier 2', () => {
    const report = run(settings({ grade: 'ST1' }), [], '2026-12-11');
    const r = result(report, 'dops-lp');
    expect(['behind', 'missing']).toContain(r.status);
    expect(r.reason).toMatch(/needed before tier 2/i);
  });

  it('an APLS that expires the week before ARCP shows as a gap', () => {
    const report = run(
      settings({ grade: 'ST3' }),
      [course({ course: 'APLS', expiryDate: '2027-06-08' })],
      '2026-12-11',
    );
    const r = result(report, 'course-apls');
    expect(['behind', 'missing']).toContain(r.status);
    expect(r.reason).toMatch(/expires 8 Jun 2027, before your ARCP/i);
  });

  it('a key capability with no tagged evidence is highlighted (zero count)', () => {
    const cov = capabilityCoverage(rb, [event({ type: 'CBD', capabilityCodes: ['DO4 CLO4 KC2'] })]);
    const d4 = cov.domains.find((d) => d.number === 4)!;
    expect(d4.capabilities.find((c) => c.kc === 2)!.events).toHaveLength(1);
    expect(d4.capabilities.find((c) => c.kc === 1)!.events).toHaveLength(0);
    expect(d4.zeroCount).toBe(6);
  });

  it('an LP DOPS rated below competent unsupervised shows "Behind: repeat needed"', () => {
    const report = run(
      settings(),
      [event({ type: 'DOPS', dops: { mandatory: true, procedure: 'LUMBAR_PUNCTURE', competentUnsupervised: false, simulated: false } })],
      '2026-12-11',
    );
    const r = result(report, 'dops-lp');
    expect(r.status).toBe('behind');
    expect(r.reason).toMatch(/repeat needed/i);
  });

  it('a current APLS and no intraosseous DOPS shows the intraosseous requirement as Done', () => {
    const report = run(settings(), [course({ course: 'APLS', expiryDate: '2029-01-01' })], '2026-12-11');
    expect(result(report, 'dops-io').status).toBe('done');
  });

  it('Safeguarding CbD, LEADER and CbD are counted under three separate requirements', () => {
    const report = run(
      settings({ grade: 'ST3' }),
      [event({ type: 'SAFEGUARDING_CBD' }), event({ type: 'LEADER' }), event({ type: 'CBD' })],
      '2026-12-11',
    );
    expect(result(report, 'safeguarding-cbd').countText).toBe('1 of 1');
    expect(result(report, 'leader').status).toBe('done');
    expect(result(report, 'cbd').countText).toBe('1 this window');
  });

  it('two DOCs, neither by a consultant, show "Behind: none by a consultant yet"', () => {
    const report = run(
      settings({ grade: 'ST4' }),
      [event({ type: 'DOC', assessorIsConsultant: 'no' }), event({ type: 'DOC', assessorIsConsultant: 'no' })],
      '2026-12-11',
    );
    const r = result(report, 'doc');
    expect(r.status).toBe('behind');
    expect(r.reason).toMatch(/none by a consultant yet/i);
  });
});

describe('Assessment Strategy 2023 table (p.6)', () => {
  it('HAT is 1 across ST1 and ST2: not a gap at ST1, due at the ST2 ARCP', () => {
    expect(result(run(settings({ grade: 'ST1' }), [], '2027-06-01'), 'hat').status).toBe('onTrack');
    expect(result(run(settings({ grade: 'ST2' }), [], '2027-06-01'), 'hat').status).toBe('missing');
    expect(result(run(settings({ grade: 'ST2' }), [event({ type: 'HAT' })], '2027-06-01'), 'hat').status).toBe('done');
  });

  it("an earlier HAT outside the window at ST2 is Can't tell, for the trainee to confirm", () => {
    const s = settings({ grade: 'ST2', lastArcpDate: '2026-06-30', gradeStartDate: '2026-08-05' });
    const r = result(run(s, [event({ type: 'HAT', date: '2026-01-10' })], '2026-12-11'), 'hat');
    expect(r.status).toBe('cantTell');
  });

  it('LEADER is optional at ST1 and ST2, 1 across ST3 and ST4, and 1 per grade at ST5 to ST7', () => {
    expect(result(run(settings({ grade: 'ST2' }), [], '2027-06-01'), 'leader').status).toBe('notNeeded');
    expect(result(run(settings({ grade: 'ST3' }), [], '2027-06-01'), 'leader').status).toBe('onTrack');
    expect(result(run(settings({ grade: 'ST4' }), [], '2027-06-01'), 'leader').status).toBe('missing');
    expect(result(run(settings({ grade: 'ST6' }), [], '2027-06-01'), 'leader').status).toBe('missing');
  });

  it('DOC is optional at ST1 to ST3 and 2 at ST4', () => {
    for (const grade of ['ST1', 'ST2', 'ST3'] as const) {
      expect(result(run(settings({ grade }), [], '2027-06-01'), 'doc').status).toBe('notNeeded');
    }
    expect(result(run(settings({ grade: 'ST4' }), [], '2027-06-01'), 'doc').status).toBe('missing');
  });

  it('all 3 MRCPCH theory papers are essential at ST3; desirable only at ST2', () => {
    expect(result(run(settings({ grade: 'ST2' }), [], '2027-06-01'), 'exam-theory').status).toBe('notNeeded');
    expect(result(run(settings({ grade: 'ST3' }), [], '2027-06-01'), 'exam-theory').status).toBe('missing');
  });

  it('assessment rules cite the Assessment Strategy page', () => {
    for (const id of ['hat', 'leader', 'doc', 'safeguarding-cbd', 'msf', 'estr', 'exam-theory']) {
      const req = rb.requirements.find((r) => r.id === id)!;
      expect(req.source.page).toBe('6');
      expect(req.confidence).toBe('Confirmed');
    }
  });
});

describe('other rules', () => {
  it('a mandatory DOPS done in simulation does not count, except intraosseous', () => {
    const report = run(
      settings(),
      [
        event({ type: 'DOPS', dops: { mandatory: true, procedure: 'LUMBAR_PUNCTURE', competentUnsupervised: true, simulated: true } }),
        event({ type: 'DOPS', dops: { mandatory: true, procedure: 'INTRAOSSEOUS', competentUnsupervised: true, simulated: true } }),
      ],
      '2026-12-11',
    );
    expect(result(report, 'dops-lp').status).toBe('behind');
    expect(result(report, 'dops-io').status).toBe('done');
  });

  it('draft and requested assessments do not count', () => {
    const report = run(
      settings(),
      [event({ type: 'SAFEGUARDING_CBD', status: 'draft' }), event({ type: 'ESTR', status: 'requested' })],
      '2026-12-11',
    );
    expect(result(report, 'safeguarding-cbd').countText).toBe('0 of 1');
    expect(result(report, 'estr').countText).toBe('0 of 1');
  });

  it('assessments outside the ARCP window do not count', () => {
    const report = run(
      settings({ lastArcpDate: '2026-06-30', gradeStartDate: '2025-08-01' }),
      [event({ type: 'SAFEGUARDING_CBD', date: '2026-06-01' })],
      '2026-12-11',
    );
    expect(result(report, 'safeguarding-cbd').status).toBe('onTrack');
    expect(result(report, 'safeguarding-cbd').countText).toBe('0 of 1');
  });

  it('a requirement of 2 is paced: behind when below the expected count for time used', () => {
    // ST4, 100%, window starts 2026-08-05; on 2027-06-01 ~0.82 of a year used: expect floor(2*0.82)=1.
    const s = settings({ grade: 'ST4', nextArcpDate: '2027-08-31' });
    const report = run(s, [], '2027-06-01');
    expect(result(report, 'doc').status).toBe('behind');
    const early = run(s, [], '2026-10-01');
    expect(result(early, 'doc').status).toBe('onTrack');
  });

  it('significant concerns are listed', () => {
    const e = event({ type: 'CBD', significantConcerns: true });
    const report = run(settings(), [e, event({ type: 'CBD' })], '2026-12-11');
    expect(report.concerns.map((c) => c.event.id)).toEqual([e.id]);
  });

  it('START is needed at ST6 only when CCT is on or before 31 March 2028', () => {
    const early = run(settings({ grade: 'ST6', cctDate: '2028-02-01' }), [], '2026-12-11');
    expect(result(early, 'start').status).toBe('behind');
    const late = run(settings({ grade: 'ST6', cctDate: '2029-02-01' }), [], '2026-12-11');
    expect(result(late, 'start').status).toBe('notNeeded');
  });

  it('every requirement links to an RCPCH source', () => {
    for (const r of rb.requirements) expect(r.source.url).toMatch(/^https:\/\/www\.rcpch\.ac\.uk\//);
  });

  it('the core syllabus has 61 key capabilities across 11 domains', () => {
    expect(rb.domains).toHaveLength(11);
    expect(rb.domains.map((d) => d.keyCapabilities.length)).toEqual([5, 6, 6, 7, 5, 3, 7, 3, 9, 4, 6]);
    for (const d of rb.domains) {
      expect(d.learningOutcome.length).toBeGreaterThan(40);
      d.keyCapabilities.forEach((k, i) => {
        expect(k.kc).toBe(i + 1);
        expect(k.text).toMatch(/^[A-Z].{20,}[.*]$/);
      });
    }
  });

  it('the generic specialty syllabus has 11 domains of key capabilities', () => {
    expect(rb.specialtyDomains).toHaveLength(11);
    expect(rb.specialtyDomains.map((d) => d.keyCapabilities.length)).toEqual([3, 5, 4, 4, 7, 6, 3, 3, 5, 3, 4]);
  });

  it('the lumbar puncture DOPS code (KC3.3) counts towards KC3 and its lumbar puncture part', () => {
    const cov = capabilityCoverage(rb, [event({ type: 'DOPS', capabilityCodes: ['DO3 CLO3 KC3.3'] })]);
    const kc3 = cov.domains[2].capabilities[2];
    expect(kc3.text).toMatch(/^Undertakes key procedures/);
    expect(kc3.events).toHaveLength(1);
    expect(kc3.parts.find((p) => p.label === 'Lumbar puncture')!.events).toHaveLength(1);
    expect(kc3.parts.find((p) => p.label === 'Peripheral venous cannula')!.events).toHaveLength(0);
    expect(cov.unrecognised).toHaveLength(0);
  });
});
