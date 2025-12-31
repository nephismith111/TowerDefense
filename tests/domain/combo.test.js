import { describe, expect, it } from 'vitest';
import { getComboMultiplier, getSupportReward } from '../../src/domain/combo.js';
import { COMBO_SETTINGS, SUPPORT_INCOME_SETTINGS } from '../../src/balance.js';

describe('combo', () => {
  it('scales combo multiplier by growth step', () => {
    expect(getComboMultiplier(0)).toBe(1);
    expect(getComboMultiplier(2)).toBeCloseTo(Math.pow(1 + COMBO_SETTINGS.growthStep, 2), 6);
  });

  it('scales support rewards by combo and wave', () => {
    const reward = getSupportReward(3);
    const expected = Math.round(SUPPORT_INCOME_SETTINGS.baseReward + (3 - 1) * SUPPORT_INCOME_SETTINGS.rewardStep);
    expect(reward).toBe(expected);
  });
});
