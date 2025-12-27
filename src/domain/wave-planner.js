import { WAVE_SETTINGS, ENEMY_SCALING, BOSS_SETTINGS, WAVE_MIX_WEIGHTS } from '../balance.js';

const normalizeWave = (wave) => Math.max(1, Math.floor(Number(wave) || 1));

export const getWaveCount = (wave) => {
  const normalized = normalizeWave(wave);
  const rawCount = WAVE_SETTINGS.baseCount * Math.pow(WAVE_SETTINGS.growthRate, normalized - 1);
  return Math.min(WAVE_SETTINGS.maxCount, Math.round(rawCount));
};

export const getEnemyScaling = (wave) => {
  const normalized = normalizeWave(wave);
  return {
    healthMultiplier: Math.pow(1 + ENEMY_SCALING.healthPerWave, normalized - 1),
    speedMultiplier: Math.pow(1 + ENEMY_SCALING.speedPerWave, normalized - 1)
  };
};

export const getBossCount = (wave) => {
  const normalized = normalizeWave(wave);
  if (normalized < BOSS_SETTINGS.startWave) return 0;
  return (normalized - BOSS_SETTINGS.startWave + 1) * BOSS_SETTINGS.perWave;
};

export const getWaveWeights = (wave) => {
  const normalized = normalizeWave(wave);
  const waveKeys = Object.keys(WAVE_MIX_WEIGHTS)
    .map((key) => Number(key))
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b);
  const selectedKey = waveKeys.reduce((candidate, key) => (key <= normalized ? key : candidate), waveKeys[0]);
  return { ...WAVE_MIX_WEIGHTS[selectedKey] };
};

const weightedPick = (weights, rng) => {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) return entries[0]?.[0];
  const roll = rng() * total;
  let cursor = 0;
  for (const [type, weight] of entries) {
    cursor += weight;
    if (roll <= cursor) return type;
  }
  return entries[entries.length - 1]?.[0];
};

export const distributeBossPositions = (totalCount, bossCount, rng = Math.random) => {
  if (bossCount <= 0 || totalCount <= 0) return [];
  const positions = [];
  for (let i = 0; i < bossCount; i += 1) {
    const segmentStart = Math.floor((i * totalCount) / bossCount);
    const segmentEnd = Math.max(segmentStart, Math.floor(((i + 1) * totalCount) / bossCount) - 1);
    const offset = Math.floor(rng() * (segmentEnd - segmentStart + 1));
    positions.push(segmentStart + offset);
  }
  return positions;
};

export const buildWaveQueue = (wave, rng = Math.random) => {
  const totalCount = getWaveCount(wave);
  const bossCount = Math.min(getBossCount(wave), totalCount);
  const baseCount = totalCount - bossCount;
  const weights = getWaveWeights(wave);
  const queue = [];

  for (let i = 0; i < baseCount; i += 1) {
    queue.push(weightedPick(weights, rng));
  }

  if (bossCount > 0) {
    const positions = distributeBossPositions(totalCount, bossCount, rng).sort((a, b) => b - a);
    positions.forEach((position) => {
      const insertAt = Math.min(position, queue.length);
      queue.splice(insertAt, 0, BOSS_SETTINGS.type);
    });
  }

  return queue;
};
