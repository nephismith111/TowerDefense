import { COMBO_SETTINGS, SUPPORT_INCOME_SETTINGS } from '../balance.js';

const normalizeCount = (count) => Math.max(0, Math.floor(Number(count) || 0));

export const getComboMultiplier = (comboCount) => {
  const normalized = normalizeCount(comboCount);
  return Math.pow(1 + COMBO_SETTINGS.growthStep, normalized);
};

export const getSupportReward = (wave = 1, difficulty = 'single') => {
  const baseByDifficulty = SUPPORT_INCOME_SETTINGS.baseRewardByDifficulty;
  const base = baseByDifficulty?.[difficulty] ?? SUPPORT_INCOME_SETTINGS.baseReward;
  const step = SUPPORT_INCOME_SETTINGS.rewardStep;
  const normalizedWave = Math.max(1, Math.floor(Number(wave) || 1));
  return Math.round(base + (normalizedWave - 1) * step);
};
