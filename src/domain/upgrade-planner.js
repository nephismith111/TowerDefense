import { UPGRADE_SETTINGS, ECONOMY_UPGRADE } from '../balance.js';
import { getMoneyCap } from './economy.js';

const normalizeCount = (count) => Math.max(0, Math.floor(Number(count) || 0));

export const getUpgradeCost = (count, settings = UPGRADE_SETTINGS) => {
  const normalized = normalizeCount(count);
  const base = settings.baseCost ?? UPGRADE_SETTINGS.baseCost;
  const growth = settings.costGrowth ?? UPGRADE_SETTINGS.costGrowth;
  return Math.ceil(base * Math.pow(1 + growth, normalized));
};

export const getUpgradeMultiplier = (count, settings = UPGRADE_SETTINGS) => {
  const normalized = normalizeCount(count);
  const step = settings.effectStep ?? UPGRADE_SETTINGS.effectStep;
  return 1 + normalized * step;
};

export const getEconomyCost = (count) => {
  const cap = getMoneyCap(count);
  return Math.ceil(cap * 0.5);
};
export const getEconomyMultiplier = (count) => getUpgradeMultiplier(count, ECONOMY_UPGRADE);
