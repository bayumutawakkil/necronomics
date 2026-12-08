import { describe, expect, it } from 'vitest';
import {
  formatCompactNumber,
  formatDuration,
  formatMissingResources,
  formatResearchEffects,
} from '@/lib/game/formatters';
import { RESEARCHES } from '@/lib/game/researches';
import { createInitialResources } from '@/lib/game/migration';

describe('lib/game/formatters', () => {
  it('formats compact numbers across K, M, and B thresholds', () => {
    expect(formatCompactNumber(0)).toBe('0');
    expect(formatCompactNumber(999.9)).toBe('999');
    expect(formatCompactNumber(1500)).toBe('1.5K');
    expect(formatCompactNumber(2_500_000)).toBe('2.5M');
    expect(formatCompactNumber(3_200_000_000)).toBe('3.2B');
  });

  it('formats durations as mm:ss or hh mm ss', () => {
    expect(formatDuration(5)).toBe('00:05');
    expect(formatDuration(125)).toBe('02:05');
    expect(formatDuration(3661)).toBe('1h 01m 01s');
  });

  it('computes missing resource shortfalls accurately', () => {
    const resources = createInitialResources();
    resources.bone = 10;
    resources.flesh = 5;

    expect(formatMissingResources({ bone: 25, flesh: 5, soul_residue: 3 }, resources)).toEqual([
      '15 bone',
      '3 soul',
    ]);
  });

  it('formats single and global research effects into readable badges', () => {
    expect(formatResearchEffects(RESEARCHES.basic_necromancy)).toEqual([
      '+20% skeleton efficiency',
    ]);
    expect(formatResearchEffects(RESEARCHES.mass_production)).toEqual([
      '+25% all facility output',
    ]);
    expect(formatResearchEffects(RESEARCHES.eternal_binding)).toEqual(['-30% all unit decay']);
    expect(formatResearchEffects(RESEARCHES.expanded_facilities)).toEqual([
      '+2 worker slots / building',
    ]);
    expect(formatResearchEffects(RESEARCHES.optimized_workflow)).toEqual([
      '-25% building upkeep',
    ]);
    expect(formatResearchEffects(RESEARCHES.efficient_necromancy)).toEqual([
      '-20% skeleton cost',
    ]);
  });
});
