import { describe, expect, it } from 'vitest';
import { formatShotTime, shotExportName, updateShotTrim } from '../../src/lib/shot-editor';

describe('shot editor trim', () => {
  it('keeps In within the source and at least one study frame before Out', () => {
    const trim = { inPoint: 1, outPoint: 5 };
    expect(updateShotTrim(trim, 'inPoint', -1, 8, 24)).toEqual({ inPoint: 0, outPoint: 5 });
    expect(updateShotTrim(trim, 'inPoint', 7, 8, 25).inPoint).toBeCloseTo(4.96);
  });

  it('keeps Out within the source and at least one study frame after In', () => {
    const trim = { inPoint: 1, outPoint: 5 };
    expect(updateShotTrim(trim, 'outPoint', 9, 8, 24).outPoint).toBe(8);
    expect(updateShotTrim(trim, 'outPoint', 0, 8, 25).outPoint).toBeCloseTo(1.04);
  });

  it('handles takes shorter than one study frame and rejects invalid values', () => {
    const short = { inPoint: 0, outPoint: 0.01 };
    expect(updateShotTrim(short, 'inPoint', 0.009, 0.01, 24)).toEqual(short);
    expect(updateShotTrim(short, 'outPoint', Number.NaN, 0.01, 24)).toBe(short);
  });

  it('formats time consistently at minute boundaries and names a WebM download', () => {
    expect(formatShotTime(59.99999)).toBe('01:00.000');
    expect(formatShotTime(73.456)).toBe('01:13.456');
    expect(shotExportName('My playblast.MOV')).toBe('My playblast-trimmed.webm');
    expect(shotExportName('a:b.webm')).toBe('a_b-trimmed.webm');
  });
});
