import { describe, expect, it } from 'vitest';
import { getFreezePulseCost, getScreenBurstCost, getScreenBurstDamage } from '../../src/domain/specials.js';
import { SPECIAL_SETTINGS } from '../../src/balance.js';

describe('specials', () => {
  it('scales screen burst cost and damage by purchase count', () => {
    expect(getScreenBurstCost(0)).toBe(SPECIAL_SETTINGS.screenBurst.baseCost);
    expect(getScreenBurstDamage(0)).toBe(SPECIAL_SETTINGS.screenBurst.baseDamage);
    expect(getScreenBurstCost(1)).toBe(
      Math.ceil(SPECIAL_SETTINGS.screenBurst.baseCost * (1 + SPECIAL_SETTINGS.screenBurst.costGrowth))
    );
  });

  it('scales freeze pulse cost by purchase count', () => {
    expect(getFreezePulseCost(0)).toBe(SPECIAL_SETTINGS.freezePulse.baseCost);
    expect(getFreezePulseCost(2)).toBe(
      Math.ceil(SPECIAL_SETTINGS.freezePulse.baseCost * Math.pow(1 + SPECIAL_SETTINGS.freezePulse.costGrowth, 2))
    );
  });
});
