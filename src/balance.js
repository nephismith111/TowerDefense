export const WAVE_BOUNTY = {
  perWave: 1000
};

export const UPGRADE_SETTINGS = {
  baseCost: 100,
  costGrowth: 0.15,
  effectStep: 0.10
};

export const ECONOMY_UPGRADE = {
  baseCost: 100,
  costGrowth: 0.15,
  effectStep: 0.10
};

export const COMBO_SETTINGS = {
  promptIntervalMs: 10000,
  growthStep: 0.01,
  resetOnWave: true
};

export const SUPPORT_INCOME_SETTINGS = {
  baseReward: 20,
  rewardStep: 0
};

export const SPECIAL_SETTINGS = {
  screenBurst: {
    baseCost: 300,
    costGrowth: 0.10,
    baseDamage: 500,
    damageGrowth: 0.10
  },
  freezePulse: {
    baseCost: 350,
    costGrowth: 0.10,
    durationMs: 10000,
    radius: 180
  }
};

export const WAVE_SETTINGS = {
  baseCount: 40,
  growthRate: 1.2,
  maxCount: 100
};

export const ENEMY_SCALING = {
  healthPerWave: 0.15,
  speedPerWave: 0.10
};

export const BOSS_SETTINGS = {
  type: 'DESTROYER',
  startWave: 7,
  perWave: 1
};

export const WAVE_MIX_WEIGHTS = {
  1: { STANDARD: 80, SLOW_TANK: 20 },
  2: { STANDARD: 70, SLOW_TANK: 20, SHIELDED: 10 },
  3: { STANDARD: 55, SLOW_TANK: 20, SHIELDED: 10, FAST: 10, SPLITTER: 5 },
  4: { STANDARD: 45, SLOW_TANK: 18, SHIELDED: 10, FAST: 12, SPLITTER: 8, STUNNER: 4, HEALER: 3 },
  5: { STANDARD: 38, SLOW_TANK: 16, SHIELDED: 10, FAST: 14, SPLITTER: 8, STUNNER: 6, HEALER: 4, REGENERATOR: 4 },
  6: { STANDARD: 32, SLOW_TANK: 14, SHIELDED: 10, FAST: 16, SPLITTER: 10, STUNNER: 7, HEALER: 6, REGENERATOR: 5 },
  7: { STANDARD: 28, SLOW_TANK: 12, SHIELDED: 10, FAST: 18, SPLITTER: 12, STUNNER: 8, HEALER: 6, REGENERATOR: 6 },
  8: { STANDARD: 24, SLOW_TANK: 10, SHIELDED: 10, FAST: 20, SPLITTER: 12, STUNNER: 10, HEALER: 7, REGENERATOR: 7 },
  9: { STANDARD: 22, SLOW_TANK: 10, SHIELDED: 9, FAST: 20, SPLITTER: 13, STUNNER: 10, HEALER: 8, REGENERATOR: 8 },
  10: { STANDARD: 20, SLOW_TANK: 9, SHIELDED: 9, FAST: 21, SPLITTER: 13, STUNNER: 11, HEALER: 8, REGENERATOR: 9 },
  11: { STANDARD: 18, SLOW_TANK: 8, SHIELDED: 9, FAST: 22, SPLITTER: 13, STUNNER: 11, HEALER: 9, REGENERATOR: 10 },
  12: { STANDARD: 16, SLOW_TANK: 7, SHIELDED: 9, FAST: 22, SPLITTER: 14, STUNNER: 12, HEALER: 10, REGENERATOR: 10 }
};
