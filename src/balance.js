export const INCOME_SETTINGS = {
  capWave: 15,
  enemyIncomePerSecond: 12,
  enemyPerWaveGrowth: 1.12
};

export const ENEMY_ESCAPE_BONUS = 1.02;

export const DEFENDER_BOUNTY = {
  base: 120,
  perWave: 35
};

export const TOWER_UPGRADES = {
  rate: {
    label: 'Rate',
    costs: [600, 2200, 7000, 20000, 50000],
    multipliers: [1.35, 1.8, 2.4, 3.2, 4.2],
    inflation: [1.10, 1.18, 1.28, 1.40, 1.55]
  },
  range: {
    label: 'Range',
    costs: [550, 2000, 6500, 19000, 42000],
    multipliers: [1.25, 1.6, 2.1, 2.75, 3.4],
    inflation: [1.08, 1.16, 1.26, 1.36, 1.50]
  },
  power: {
    label: 'Power',
    costs: [700, 2600, 8200, 24000, 60000],
    multipliers: [1.5, 2.2, 3.1, 4.3, 5.6],
    inflation: [1.12, 1.22, 1.34, 1.48, 1.65]
  },
  velocity: {
    label: 'Velocity',
    costs: [480, 1800, 5200, 15000, 36000],
    multipliers: [1.3, 1.75, 2.3, 3.0, 3.8],
    inflation: [1.07, 1.15, 1.24, 1.34, 1.46]
  }
};

export const ENEMY_UPGRADE_TIERS = {
  speed: {
    label: 'Speed',
    costs: [500, 2000, 7000, 22000, 60000],
    multipliers: [1.4, 1.9, 2.5, 3.2, 4.0],
    inflation: [1.12, 1.22, 1.34, 1.48, 1.65]
  },
  health: {
    label: 'Health',
    costs: [650, 2300, 7800, 24000, 65000],
    multipliers: [1.45, 2.1, 2.9, 3.8, 4.8],
    inflation: [1.14, 1.26, 1.38, 1.52, 1.70]
  }
};

export const HAILSTORM_CONFIG = {
  key: 'h',
  baseCost: 600,
  costMultiplier: 10,
  cooldownMs: 8000,
  damageRatio: 0.2
};
