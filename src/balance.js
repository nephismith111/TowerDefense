export const WAVE_BOUNTY = {
  perWave: 500
};

export const UPGRADE_SETTINGS = {
  baseCost: 100,
  costGrowth: 0.30,
  effectStep: 0.10
};

export const ECONOMY_UPGRADE = {
  baseCost: 200,
  costGrowth: 0.30,
  effectStep: 0.10
};

export const MONEY_CAP = {
  base: 5000,
  perEconomyUpgrade: 10000
};

export const COMBO_SETTINGS = {
  promptIntervalMs: 10000,
  growthStep: 0.15,
  resetOnWave: true
};

export const MATH_DIFFICULTY_OPTIONS = [
  { id: 'single', label: 'Single Digit (+/-)', range: [0, 9], ops: ['+', '-'] },
  { id: 'double', label: 'Double Digit (+/-)', range: [10, 99], ops: ['+', '-'] },
  { id: 'mix', label: 'Mixed +/-, x (1-12)', range: [1, 12], ops: ['+', '-', 'x'] }
];

export const SUPPORT_INCOME_SETTINGS = {
  baseReward: 22,
  baseRewardByDifficulty: {
    single: 22,
    double: 75,
    mix: 80
  },
  rewardStep: 0
};

export const SPECIAL_SETTINGS = {
  screenBurst: {
    baseCost: 100,
    costGrowth: 1.0,
    baseDamage: 500,
    damageGrowth: 1.0
  },
  freezePulse: {
    baseCost: 100,
    costGrowth: 1.0,
    durationMs: 10000,
    radius: 180
  }
};

export const TOWER_SCALING = {
  costGrowth: 0.13,
  towersPerLevel: 5,
  powerGrowth: 1.0
};

export const WAVE_SETTINGS = {
  baseCount: 40,
  growthRate: 1.2,
  maxCount: 70
};

export const ENEMY_SCALING = {
  healthPerWave: 0.20,
  speedPerWave: 0
};

export const BOSS_SETTINGS = {
  type: 'DESTROYER',
  startWave: 5,
  perWave: 1
};

export const WAVE_MIX_WEIGHTS = {
  1: { STANDARD: 80, SLOW_TANK: 20 },
  2: { STANDARD: 70, SLOW_TANK: 20, SHIELDED: 10 },
  3: { STANDARD: 54, SLOW_TANK: 19, SHIELDED: 10, FAST: 10, SPLITTER: 5, SKY_BOMBER: 2 },
  4: { STANDARD: 44, SLOW_TANK: 17, SHIELDED: 10, FAST: 12, SPLITTER: 8, STUNNER: 4, HEALER: 3, SKY_BOMBER: 2 },
  5: { STANDARD: 37, SLOW_TANK: 15, SHIELDED: 10, FAST: 14, SPLITTER: 8, STUNNER: 6, HEALER: 4, REGENERATOR: 4, SKY_BOMBER: 2 },
  6: { STANDARD: 31, SLOW_TANK: 13, SHIELDED: 10, FAST: 16, SPLITTER: 10, STUNNER: 7, HEALER: 6, REGENERATOR: 5, SKY_BOMBER: 2 },
  7: { STANDARD: 27, SLOW_TANK: 12, SHIELDED: 10, FAST: 18, SPLITTER: 12, STUNNER: 8, HEALER: 6, REGENERATOR: 6, BOMBER: 2, SKY_BOMBER: 1 },
  8: { STANDARD: 23, SLOW_TANK: 10, SHIELDED: 10, FAST: 20, SPLITTER: 12, STUNNER: 10, HEALER: 7, REGENERATOR: 7, BOMBER: 2, SKY_BOMBER: 1 },
  9: { STANDARD: 21, SLOW_TANK: 10, SHIELDED: 9, FAST: 20, SPLITTER: 13, STUNNER: 10, HEALER: 8, REGENERATOR: 8, BOMBER: 3, SKY_BOMBER: 1 },
  10: { STANDARD: 19, SLOW_TANK: 9, SHIELDED: 9, FAST: 21, SPLITTER: 13, STUNNER: 11, HEALER: 8, REGENERATOR: 9, BOMBER: 3, SKY_BOMBER: 1 },
  11: { STANDARD: 17, SLOW_TANK: 8, SHIELDED: 9, FAST: 22, SPLITTER: 13, STUNNER: 11, HEALER: 9, REGENERATOR: 10, BOMBER: 4, SKY_BOMBER: 1 },
  12: { STANDARD: 15, SLOW_TANK: 7, SHIELDED: 9, FAST: 22, SPLITTER: 14, STUNNER: 12, HEALER: 10, REGENERATOR: 10, BOMBER: 4, SKY_BOMBER: 1 }
};
