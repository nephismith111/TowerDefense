export const INCOME_SETTINGS = {
  capWave: 15,
  enemyIncomePerSecond: 20,
  enemyPerWaveGrowth: 1.18
};

export const ENEMY_ESCAPE_BONUS = 1.05;

export const DEFENDER_BOUNTY = {
  base: 200,
  perWave: 50
};

export const TOWER_UPGRADES = {
  rate: {
    label: 'Rate',
    costs: [1200, 6000, 25000, 90000, 220000],
    multipliers: [1.8, 3.5, 7, 12.5, 20],
    inflation: [1.25, 1.4, 1.6, 1.8, 2.0]
  },
  range: {
    label: 'Range',
    costs: [1000, 4200, 16000, 60000, 160000],
    multipliers: [1.6, 2.6, 4.2, 6.2, 9],
    inflation: [1.2, 1.35, 1.5, 1.7, 1.9]
  },
  power: {
    label: 'Power',
    costs: [1500, 7500, 35000, 120000, 320000],
    multipliers: [2.3, 5, 10.5, 19, 32],
    inflation: [1.3, 1.5, 1.75, 2.0, 2.3]
  },
  velocity: {
    label: 'Velocity',
    costs: [900, 4200, 18000, 68000, 180000],
    multipliers: [1.6, 2.7, 4.5, 7, 10.5],
    inflation: [1.18, 1.32, 1.5, 1.7, 1.9]
  }
};

export const ENEMY_UPGRADE_TIERS = {
  speed: {
    label: 'Speed',
    costs: [800, 4000, 20000, 90000, 240000],
    multipliers: [1.8, 3.2, 5.5, 9, 14],
    inflation: [1.35, 1.55, 1.8, 2.1, 2.4]
  },
  health: {
    label: 'Health',
    costs: [1000, 5200, 26000, 110000, 280000],
    multipliers: [2.0, 3.8, 6.5, 10.5, 17],
    inflation: [1.4, 1.65, 1.95, 2.25, 2.6]
  }
};

export const HAILSTORM_CONFIG = {
  key: 'h',
  baseCost: 600,
  costMultiplier: 10,
  cooldownMs: 8000,
  damageRatio: 0.2
};
