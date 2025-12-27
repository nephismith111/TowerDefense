import { WAVE_BOUNTY } from '../balance.js';

const normalizeWave = (wave) => Math.max(1, Math.floor(Number(wave) || 1));

export const getWaveBounty = (wave) => {
  const normalized = normalizeWave(wave);
  return Math.round(WAVE_BOUNTY.perWave * normalized);
};
