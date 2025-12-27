import { describe, expect, it } from 'vitest';
import { getEconomyCost, getEconomyMultiplier, getUpgradeCost, getUpgradeMultiplier } from '../../src/domain/upgrade-planner.js';
import { ECONOMY_UPGRADE, UPGRADE_SETTINGS } from '../../src/balance.js';

describe('upgrade planner', () => {
  it('scales costs by growth rate', () => {
    expect(getUpgradeCost(0, UPGRADE_SETTINGS)).toBe(UPGRADE_SETTINGS.baseCost);
    expect(getUpgradeCost(1, UPGRADE_SETTINGS)).toBe(Math.ceil(UPGRADE_SETTINGS.baseCost * (1 + UPGRADE_SETTINGS.costGrowth)));
  });

  it('scales multipliers by step', () => {
    expect(getUpgradeMultiplier(0, UPGRADE_SETTINGS)).toBe(1);
    expect(getUpgradeMultiplier(3, UPGRADE_SETTINGS)).toBe(1 + 3 * UPGRADE_SETTINGS.effectStep);
  });

  it('uses economy settings for economy upgrades', () => {
    expect(getEconomyCost(0)).toBe(ECONOMY_UPGRADE.baseCost);
    expect(getEconomyMultiplier(2)).toBe(1 + 2 * ECONOMY_UPGRADE.effectStep);
  });
});
