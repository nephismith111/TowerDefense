import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG, Enemy, Projectile, Tower, createGame, setGame } from '../src/game.js';

const buildDom = () => {
    document.body.innerHTML = `
        <div>
            <div class="hud">
                <div class="stats">
                    <span>💰 Money: <span id="money">150</span></span>
                    <span>❤️ Lives: <span id="lives">15</span></span>
                    <span>🌊 Wave: <span id="wave">1</span></span>
                    <span>⚡ Speed: <select id="gameSpeed">
                        <option value="1">1x</option>
                        <option value="2">2x</option>
                    </select></span>
                </div>
            </div>
            <div class="game-layout">
                <div id="enemyLegend" class="side-panel">
                    <h3>Enemy Types</h3>
                    <div class="legend-grid"></div>
                </div>
                <canvas id="gameCanvas" width="800" height="600"></canvas>
                <div class="powerups-container">
                    <button id="boostRate" class="powerup-button" data-type="rate">
                        Rate +10%
                        <div class="powerup-cost">$475</div>
                        <div class="powerup-count">0</div>
                    </button>
                    <button id="boostRange" class="powerup-button" data-type="range">
                        Range +10%
                        <div class="powerup-cost">$525</div>
                        <div class="powerup-count">0</div>
                    </button>
                    <button id="boostPower" class="powerup-button" data-type="power">
                        Power +10%
                        <div class="powerup-cost">$500</div>
                        <div class="powerup-count">0</div>
                    </button>
                    <button id="boostVelocity" class="powerup-button" data-type="velocity">
                        Velocity +10%
                        <div class="powerup-cost">$450</div>
                        <div class="powerup-count">0</div>
                    </button>
                </div>
                <div class="side-panel">
                    <h3>Available Towers</h3>
                    <div id="towerSelection" class="tower-grid"></div>
                </div>
            </div>
        </div>
        <div class="test-enemy-overlay">
            <span id="enemyBudget"></span>
            <span id="enemyQueueCount"></span>
            <span id="enemyQueueLimit"></span>
            <span id="enemyQueueLength"></span>
            <span id="enemyWaveTimer"></span>
            <span id="enemyAutoWaveStatus"></span>
            <div id="enemyKeyList"></div>
            <div id="enemyUpgradeList"></div>
            <span id="enemyAutoWaveKey"></span>
            <span id="enemyAutoWaveCost"></span>
        </div>
    `;
};

afterEach(() => {
    setGame(null);
    document.body.innerHTML = '';
});

describe('Enemy scaling', () => {
    it('increases stats with wave number', () => {
        setGame({ wave: 3, deltaTime: 16, speedMultiplier: 1, enemies: [] });
        const enemy = new Enemy('standard', CONFIG.DEFAULT_PATH_POINTS);
        const base = CONFIG.ENEMY_TYPES.STANDARD;
        const multiplier = Math.pow(CONFIG.WAVE_INCREASE_RATE, 2);

        expect(enemy.health).toBeCloseTo(base.health * multiplier);
        expect(enemy.speed).toBeCloseTo(base.speed * multiplier);
        expect(enemy.value).toBeCloseTo(base.value * multiplier);
    });
});

describe('Projectile behaviour', () => {
    it('applies splash damage within radius', () => {
        const target = { x: 0, y: 0, takeDamage: vi.fn() };
        const nearby = { x: 20, y: 0, takeDamage: vi.fn() };
        const distant = { x: 100, y: 0, takeDamage: vi.fn() };
        setGame({ enemies: [target, nearby, distant] });

        const projectile = new Projectile(0, 0, target, 10, 'splash');
        projectile.hit();

        expect(target.takeDamage).toHaveBeenCalledWith(10);
        expect(nearby.takeDamage).toHaveBeenCalledWith(10);
        expect(distant.takeDamage).not.toHaveBeenCalled();
    });
});

describe('GameState placement helpers', () => {
    beforeEach(() => {
        buildDom();
    });

    it('rejects placements directly on the path', () => {
        const game = createGame({ documentRef: document });
        const firstPoint = game.path[0];
        expect(game.isValidTowerPosition(firstPoint.x, firstPoint.y)).toBe(false);
    });

    it('allows placements away from the path', () => {
        const game = createGame({ documentRef: document });
        let openSpot = null;
        for (let x = CONFIG.GRID_SIZE; x < CONFIG.CANVAS_WIDTH; x += CONFIG.GRID_SIZE) {
            for (let y = CONFIG.GRID_SIZE; y < CONFIG.CANVAS_HEIGHT; y += CONFIG.GRID_SIZE) {
                if (game.isValidTowerPosition(x, y)) {
                    openSpot = { x, y };
                    break;
                }
            }
            if (openSpot) break;
        }
        expect(openSpot).not.toBeNull();
        expect(game.isValidTowerPosition(openSpot.x, openSpot.y)).toBe(true);
    });
});

describe('Tower targeting', () => {
    it('limits spreadshot towers to three targets', () => {
        const tower = new Tower(0, 0, 'spreadshot');
        const enemies = [
            { x: 10, y: 0 },
            { x: 20, y: 0 },
            { x: 30, y: 0 },
            { x: 40, y: 0 }
        ];

        const targets = tower.findTargets(enemies);
        expect(targets).toHaveLength(3);
    });
});

describe('Enemy multiplayer controls', () => {
    beforeEach(() => {
        buildDom();
    });

    it('spends budget when queueing enemies', () => {
        const game = createGame({ documentRef: document });
        game.enemyBudget = 1000;
        const initialBudget = game.enemyBudget;
        const success = game.enqueueEnemyByType('STANDARD');
        expect(success).toBe(true);
        expect(game.enemyQueue.length).toBe(1);
        expect(game.enemyBudget).toBeLessThan(initialBudget);
    });

    it('applies speed upgrade and increases modifier', () => {
        const game = createGame({ documentRef: document });
        game.enemyBudget = 1000;
        const success = game.applyEnemyUpgrade('speed');
        expect(success).toBe(true);
        expect(game.enemyModifiers.speed).toBeGreaterThan(1);
    });

    it('deploys queued enemies before random selection', () => {
        const game = createGame({ documentRef: document });
        game.enemyBudget = 1000;
        game.wave = 4;
        game.enqueueEnemyByType('FAST');
        const spawnedBefore = game.enemies.length;
        game.spawnEnemy();
        expect(game.enemies.length).toBe(spawnedBefore + 1);
        expect(game.enemyQueue.length).toBe(0);
        expect(game.enemies[spawnedBefore].id).toBe('fast');
    });
});

describe('Enemy abilities', () => {
    beforeEach(() => {
        buildDom();
    });

    it('stunner applies stun to towers within radius', () => {
        const game = createGame({ documentRef: document });
        const tower = new Tower(0, 0, 'rapid');
        game.towers.push(tower);
        const stunner = new Enemy('stunner', CONFIG.DEFAULT_PATH_POINTS, game);
        stunner.x = 0;
        stunner.y = 0;
        stunner.update(game);
        expect(tower.stunnedUntil).toBeGreaterThan(game.time);
    });
});
