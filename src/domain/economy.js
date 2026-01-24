import { ECONOMY_UPGRADE, MONEY_CAP, WAVE_BOUNTY } from '../balance.js';

const normalizeWave = (wave) => Math.max(1, Math.floor(Number(wave) || 1));

export const getWaveBounty = (wave) => {
  const normalized = normalizeWave(wave);
  return Math.round(WAVE_BOUNTY.perWave * normalized);
};

export const getMoneyCap = (economyCount = 0) => {
  const count = Math.max(0, Math.floor(Number(economyCount) || 0));
  const base = MONEY_CAP.base;
  const step = ECONOMY_UPGRADE?.effectStep;
  if (Number.isFinite(step)) {
    return Math.round(base * (1 + count * step));
  }
  return base + count * MONEY_CAP.perEconomyUpgrade;
};
