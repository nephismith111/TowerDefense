import { generateOrthogonalPath } from './utils/path.js';

const GRID_SIZE = 40;
const INITIAL_MONEY = 100000;
const INITIAL_LIVES = 20;
const CANVAS_WIDTH = 1040;
const CANVAS_HEIGHT = 780;
const ENEMY_SPAWN_INTERVAL = 300;
const MAX_ENEMIES_PER_WAVE = 70;
const WAVE_INCREASE_RATE = 1.350;

const DEFAULT_PATH_POINTS = [
    { x: 0, y: 120 },
    { x: 120, y: 120 },
    { x: 120, y: 200 },
    { x: 200, y: 200 },
    { x: 200, y: 100 },
    { x: 300, y: 100 },
    { x: 300, y: 300 },
    { x: 400, y: 300 },
    { x: 400, y: 150 },
    { x: 500, y: 150 },
    { x: 500, y: 400 },
    { x: 600, y: 400 },
    { x: 600, y: 200 },
    { x: 700, y: 200 },
    { x: 700, y: 120 },
    { x: 800, y: 120 }
];

export const CONFIG = {
    GRID_SIZE,
    INITIAL_MONEY,
    INITIAL_LIVES,
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    ENEMY_SPAWN_INTERVAL,
    MAX_ENEMIES_PER_WAVE,
    WAVE_INCREASE_RATE,
    DEFAULT_PATH_POINTS,
    generatePath: ({ random = Math.random } = {}) => generateOrthogonalPath({
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        gridSize: GRID_SIZE,
        random
    }),

    TOWER_TYPES: {
        RAPID: {
            id: 'rapid',
            cost: 45,
            range: 100,
            damage: 5,
            fireRate: 250,
            color: '#2ecc71',
            name: 'Rapid Fire',
            description: 'Fast but weak shots',
            maxCount: 12,
            minWave: 1
        },
        BALANCED: {
            id: 'balanced',
            cost: 68,
            range: 130,
            damage: 14,
            fireRate: 800,
            color: '#3498db',
            name: 'Balanced',
            description: 'All-round performer',
            maxCount: 10,
            minWave: 1,
            style: {
                border: '2px solid #2980b9',
                shadow: '0 0 10px rgba(52, 152, 219, 0.5)'
            }
        },
        SNIPER: {
            id: 'sniper',
            cost: 113,
            range: 250,
            damage: 200,
            fireRate: 2000,
            color: '#e74c3c',
            name: 'Sniper',
            description: 'Long range, high damage',
            maxCount: 6,
            minWave: 1
        },
        SPLASH: {
            id: 'splash',
            cost: 130,
            range: 110,
            damage: 24,
            fireRate: 1200,
            color: '#e67e22',
            name: 'Splash Damage',
            special: 'splash',
            description: 'Area damage',
            maxCount: 7,
            minWave: 1
        },
        SLOW: {
            id: 'slow',
            cost: 100,
            range: 140,
            damage: 11,
            fireRate: 1000,
            color: '#9b59b6',
            name: 'Slowing Tower',
            special: 'slow',
            description: 'Slows enemies',
            maxCount: 5,
            minWave: 1
        },
        FREEZE: {
            id: 'freeze',
            cost: 150,
            range: 115,
            damage: 7,
            fireRate: 1500,
            color: '#00ffff',
            name: 'Freeze Ray',
            special: 'freeze',
            description: 'Temporarily freezes',
            maxCount: 4,
            minWave: 1,
            style: {
                border: '2px solid #00cccc',
                shadow: '0 0 15px rgba(0, 255, 255, 0.6)'
            }
        },
        TAX: {
            id: 'tax',
            cost: 115,
            range: 110,
            damage: 3,
            fireRate: 1000,
            color: '#8e44ad',
            name: 'Tax Tower',
            special: 'tax',
            description: 'Drains over time',
            maxCount: 5,
            minWave: 1
        },
        SPREADSHOT: {
            id: 'spreadshot',
            cost: 165,
            range: 200,
            damage: 13,
            fireRate: 1200,
            color: '#f1c40f',
            name: 'Spread Shot',
            special: 'spread',
            description: 'Hits multiple targets',
            maxCount: 6,
            minWave: 1
        },
        LASER: {
            id: 'laser',
            cost: 190,
            range: 150,
            damage: 2,
            fireRate: 75,
            color: '#ffffff',
            name: 'Laser Beam',
            special: 'laser',
            description: 'Continuous damage',
            maxCount: 8,
            minWave: 1,
            style: {
                border: '2px solid #cccccc',
                shadow: '0 0 20px rgba(255, 255, 255, 0.8)'
            }
        },
        SIEGE: {
            id: 'siege',
            cost: 1500,
            range: 280,
            damage: 300,
            fireRate: 8000,
            color: '#d35400',
            name: 'Siege Cannon',
            special: 'siege',
            description: 'Heavy splash bombardment',
            maxCount: 3,
            minWave: 1
        },
        SHIELD: {
            id: 'shield',
            cost: 1500,
            range: 200,
            damage: 0,
            fireRate: 0,
            color: '#7f8c8d',
            name: 'Shield Beacon',
            special: 'shield',
            description: 'Blocks destroyer shots',
            maxCount: 3,
            minWave: 1
        },
        MONEY: {
            id: 'money',
            cost: 120,
            range: 0,
            damage: 0,
            fireRate: 0,
            color: '#ffd700',
            name: 'Money Maker',
            special: 'money',
            description: 'Generates income',
            maxCount: 6,
            minWave: 1
        }
    },

    ENEMY_TYPES: {
        STANDARD: {
            id: 'standard',
            speed: 1,
            health: 25,
            value: 8,
            cost: 20,
            color: '#e74c3c',
            size: 10,
            description: 'Standard Baddie',
            minWave: 1,
            maxPerWaveBase: 40,
            maxPerWaveGrowth: 1.15,
            style: {
                border: '2px solid #c0392b',
                shadow: '0 0 8px rgba(231, 76, 60, 0.6)'
            }
        },
        FAST: {
            id: 'fast',
            speed: 4,
            health: 15,
            value: 12,
            cost: 30,
            color: '#f1c40f',
            size: 8,
            description: 'Fast Runner',
            minWave: 2,
            maxPerWaveBase: 12,
            maxPerWaveGrowth: 1.18,
            special: 'fast'
        },
        SLOW_TANK: {
            id: 'slow_tank',
            speed: 0.4,
            health: 150,
            value: 25,
            cost: 60,
            color: '#34495e',
            size: 15,
            description: 'Heavy Tank',
            minWave: 3,
            maxPerWaveBase: 6,
            maxPerWaveGrowth: 1.15
        },
        SHIELDED: {
            id: 'shielded',
            speed: 0.8,
            health: 40,
            shield: 200,
            value: 20,
            cost: 75,
            color: '#368588',
            size: 12,
            description: 'Shielded Unit',
            minWave: 3,
            maxPerWaveBase: 5,
            maxPerWaveGrowth: 1.14,
            special: 'shield'
        },
        REGENERATOR: {
            id: 'regenerator',
            speed: 0.9,
            health: 45,
            value: 30,
            cost: 85,
            color: '#ff69b4',
            size: 10,
            description: 'Self-Healer',
            minWave: 4,
            maxPerWaveBase: 4,
            maxPerWaveGrowth: 1.15,
            special: 'regenerate'
        },
        HEALER: {
            id: 'healer',
            speed: 0.6,
            health: 60,
            value: 40,
            cost: 110,
            color: '#00ff00',
            size: 12,
            description: 'Squad Medic',
            minWave: 4,
            maxPerWaveBase: 3,
            maxPerWaveGrowth: 1.12,
            special: 'heal'
        },
        STUNNER: {
            id: 'stunner',
            speed: 1.1,
            health: 50,
            value: 45,
            cost: 120,
            color: '#9b59b6',
            size: 10,
            description: 'Tower Disruptor',
            minWave: 5,
            maxPerWaveBase: 3,
            maxPerWaveGrowth: 1.12,
            special: 'stun'
        },
        SPLITTER: {
            id: 'splitter',
            speed: 0.8,
            health: 45,
            value: 50,
            cost: 135,
            color: '#2ecc71',
            size: 10,
            description: 'Splitting Unit',
            minWave: 5,
            maxPerWaveBase: 2,
            maxPerWaveGrowth: 1.15,
            special: 'split'
        },
        DESTROYER: {
            id: 'destroyer',
            speed: 0.4,
            health: 800,
            value: 100,
            cost: 260,
            color: '#4a0404',
            size: 20,
            description: 'Tower Destroyer',
            minWave: 5,
            maxPerWaveBase: 1,
            maxPerWaveGrowth: 1.2,
            special: 'destroy',
            style: {
                border: '3px solid #ff0000',
                shadow: '0 0 15px rgba(255, 0, 0, 0.8)'
            },
            projectileSpeed: 4,
            fireRate: 5000,
            explosionRadius: 150,
            maxPerWave: 30,
            spawnProbability: 0.10
        },
        SKY_BOMBER: {
            id: 'sky_bomber',
            speed: 1.1,
            health: 260,
            value: 28,
            cost: 90,
            color: '#7f8c8d',
            size: 14,
            description: 'Sky Bomber',
            minWave: 3,
            maxPerWaveBase: 6,
            maxPerWaveGrowth: 1.15,
            special: 'bombard',
            movement: 'seek_tower',
            bombRange: 1,
            bombRadius: 70,
            bombCooldown: 2600,
            bombSpeed: 3.2,
            style: {
                border: '2px solid #2c3e50',
                shadow: '0 0 10px rgba(127, 140, 141, 0.6)'
            }
        },
        BOMBER: {
            id: 'bomber',
            speed: 0.3,
            health: 800,
            value: 200,
            cost: 320,
            color: '#ff6b6b',
            size: 25,
            description: 'Explosive Unit',
            minWave: 5,
            maxPerWaveBase: 1,
            maxPerWaveGrowth: 1.18,
            special: 'explode',
            explosionRadius: 150,
            style: {
                border: '3px solid #000000',
                shadow: '0 0 15px rgba(231, 76, 60, 0.6)'
            },
            projectileSpeed: 2.5,
            baseFireRate: 2500
        }
    }
};
