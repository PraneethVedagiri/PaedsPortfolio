import { describe, expect, it } from 'vitest';
import { extractCodes, normaliseCode } from './capabilities';

describe('capability codes', () => {
  it('reads whole and decimal KC numbers', () => {
    const codes = extractCodes(
      'Key Capability 2: text (DO4 CLO4 KC2), Key Capability 3.3: Undertakes key procedure of lumbar puncture (DO3 CLO3 KC3.3)',
    );
    expect(codes.map((c) => c.raw)).toEqual(['DO4 CLO4 KC2', 'DO3 CLO3 KC3.3']);
    expect(codes.map((c) => c.key)).toEqual(['DO4 CLO4 KC2', 'DO3 CLO3 KC3']);
  });

  it('reads KC<n>.<part> as part of capability n', () => {
    expect(normaliseCode('DO3 CLO3 KC3.3')).toBe('DO3 CLO3 KC3');
    expect(extractCodes('DO3 CLO3 KC3.3')[0].sub).toBe(3);
    expect(normaliseCode('DO4 CLO4 KC2.1')).toBe('DO4 CLO4 KC2');
  });

  it('ignores case and extra spaces', () => {
    expect(normaliseCode('do9  clo9 kc3')).toBe('DO9 CLO9 KC3');
  });
});
