import { MONEY_CAP, WAVE_BOUNTY } from '../balance.js';

const normalizeWave = (wave) => Math.max(1, Math.floor(Number(wave) || 1));

export const getWaveBounty = (wave) => {
  const normalized = normalizeWave(wave);
  return Math.round(WAVE_BOUNTY.perWave * normalized);
};

export const getMoneyCap = (economyCount = 0) => {
  const count = Math.max(0, Math.floor(Number(economyCount) || 0));
  return MONEY_CAP.base + count * MONEY_CAP.perEconomyUpgrade;
};
