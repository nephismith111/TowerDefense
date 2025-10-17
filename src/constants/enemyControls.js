import { ENEMY_ESCAPE_BONUS, ENEMY_UPGRADE_TIERS, HAILSTORM_CONFIG, INCOME_SETTINGS } from '../balance.js';

export const ENEMY_HOTKEYS = {
    '1': 'STANDARD',
    '2': 'FAST',
    '3': 'SLOW_TANK',
    '4': 'SHIELDED',
    '5': 'REGENERATOR',
    '6': 'INVISIBLE',
    '7': 'HEALER',
    '8': 'STUNNER',
    '9': 'SPLITTER',
    '0': 'DESTROYER'
};

export const ENEMY_SPECIAL_KEYS = {
    bomber: { key: 'b', type: 'BOMBER' }
};

export const ENEMY_QUEUE_CONFIG = {
    maxSize: 100,
    spawnIntervalMs: 300
};

export const ENEMY_INCOME_CONFIG = {
    baseBudget: 600,
    incomePerSecond: INCOME_SETTINGS.enemyIncomePerSecond,
    perWaveGrowth: INCOME_SETTINGS.enemyPerWaveGrowth,
    capWave: INCOME_SETTINGS.capWave,
    escapeBonusMultiplier: ENEMY_ESCAPE_BONUS
};

const createUpgradeConfig = (key, tiers) => ({
    key,
    label: tiers.label,
    costs: Array.isArray(tiers.costs) ? [...tiers.costs] : [],
    multipliers: Array.isArray(tiers.multipliers) ? [...tiers.multipliers] : [],
    inflation: Array.isArray(tiers.inflation) ? [...tiers.inflation] : [],
    maxLevel: Array.isArray(tiers.costs) ? tiers.costs.length : 0
});

export const ENEMY_UPGRADES = {
    speed: createUpgradeConfig('q', ENEMY_UPGRADE_TIERS.speed),
    health: createUpgradeConfig('w', ENEMY_UPGRADE_TIERS.health)
};

export const AUTO_WAVE_CONFIG = {
    keyCode: 'Space',
    cost: 460,
    cooldownMs: 15000,
    payload: ['STANDARD', 'STANDARD', 'FAST', 'FAST', 'SLOW_TANK', 'SHIELDED'],
    label: 'Auto Wave'
};

export const HAILSTORM_KEY = HAILSTORM_CONFIG.key;
