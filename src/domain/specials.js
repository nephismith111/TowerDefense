import { SPECIAL_SETTINGS } from '../balance.js';

const normalizeCount = (count) => Math.max(0, Math.floor(Number(count) || 0));

export const getScreenBurstCost = (count) => {
  const normalized = normalizeCount(count);
  return Math.ceil(SPECIAL_SETTINGS.screenBurst.baseCost * Math.pow(1 + SPECIAL_SETTINGS.screenBurst.costGrowth, normalized));
};

export const getScreenBurstDamage = (count) => {
  const normalized = normalizeCount(count);
  return Math.round(SPECIAL_SETTINGS.screenBurst.baseDamage * Math.pow(1 + SPECIAL_SETTINGS.screenBurst.damageGrowth, normalized));
};

export const getFreezePulseCost = (count) => {
  const normalized = normalizeCount(count);
  return Math.ceil(SPECIAL_SETTINGS.freezePulse.baseCost * Math.pow(1 + SPECIAL_SETTINGS.freezePulse.costGrowth, normalized));
};
