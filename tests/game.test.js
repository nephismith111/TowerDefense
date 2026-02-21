import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG, Enemy, Projectile, Tower, createGame, setGame } from '../src/game.js';
import { getEnemyScaling } from '../src/domain/wave-planner.js';

const buildDom = () => {
    document.body.innerHTML = `
        <div class="game-container">
            <header class="hud">
                <div class="hud-row">
                    <div class="hud-column enemy-column">
                        <div class="stat-line">
                            <span>Budget</span>
                            <strong id="enemyBudget">600</strong>
                        </div>
                        <div class="stat-line">
                            <span>Sent</span>
                            <strong><span id="enemyQueueCount">0</span>/<span id="enemyQueueLimit">100</span></strong>
                        </div>
                        <div class="stat-line">
                            <span>Pending</span>
                            <strong id="enemyQueueLength">0</strong>
                        </div>
                    </div>
                    <div class="hud-column shared-column">
                        <div class="shared-metrics">
                            <div class="metric">
                                <span>Wave</span>
                                <strong id="wave">1</strong>
                            </div>
                            <div class="metric">
                                <span>Timer</span>
                                <strong id="enemyWaveTimer">60.0s</strong>
                            </div>
                            <div class="metric">
                                <span>Auto</span>
                                <strong id="enemyAutoWaveStatus">Ready</strong>
                            </div>
                        </div>
                        <div class="shared-controls">
                            <label>Speed
                                <select id="gameSpeed">
                                    <option value="0.25">0.25x</option>
                                    <option value="0.5">0.5x</option>
                                    <option value="1" selected>1x</option>
                                    <option value="2">2x</option>
                                </select>
                            </label>
                            <button id="advanceWaveButton" type="button">Advance Wave</button>
                            <span><span id="enemyAutoWaveKey">Space</span><span id="enemyAutoWaveCost">$460</span></span>
                        </div>
                    </div>
                    <div class="hud-column player-column">
                        <div class="stat-line">
                            <span>Money</span>
                            <strong id="money">1200</strong>
                        </div>
                        <div class="stat-line">
                            <span>Lives</span>
                            <strong id="lives">20</strong>
                        </div>
                    </div>
                </div>
            </header>
            <div class="battlefield">
                <aside class="control-panel enemy-panel">
                    <div id="enemyKeyList"></div>
                    <div id="enemyUpgradeList"></div>
                    <section id="enemyLegend">
                        <div class="legend-grid"></div>
                    </section>
                </aside>
                <main class="canvas-stage">
                    <canvas id="gameCanvas" width="800" height="600"></canvas>
                </main>
                <aside class="control-panel player-panel">
                    <div id="towerSelection" class="tower-grid"></div>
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
                </aside>
            </div>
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
        const scaling = getEnemyScaling(3);

        expect(enemy.health).toBeCloseTo(base.health * scaling.healthMultiplier);
        expect(enemy.speed).toBeCloseTo(base.speed * scaling.speedMultiplier);
        expect(enemy.value).toBeCloseTo(base.value * scaling.healthMultiplier);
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

describe('GameState speed control', () => {
    beforeEach(() => {
        buildDom();
    });

    it('defaults speed selector to 1x', () => {
        createGame({ documentRef: document });
        const speedControl = document.getElementById('gameSpeed');
        expect(speedControl.value).toBe('1');
    });

    it('supports half-speed gameplay', () => {
        const game = createGame({ documentRef: document });
        const speedControl = document.getElementById('gameSpeed');
        speedControl.value = '0.5';
        speedControl.dispatchEvent(new Event('change'));

        expect(game.speedMultiplier).toBe(0.5);
    });

    it('supports quarter-speed gameplay', () => {
        const game = createGame({ documentRef: document });
        const speedControl = document.getElementById('gameSpeed');
        speedControl.value = '0.25';
        speedControl.dispatchEvent(new Event('change'));

        expect(game.speedMultiplier).toBe(0.25);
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

describe('Tower level progression', () => {
    beforeEach(() => {
        buildDom();
    });

    it('levels up every five placements per tower type', () => {
        const game = createGame({ documentRef: document });

        game.towerPlacedCounts.rapid = 0;
        expect(game.getNextTowerLevel('rapid')).toBe(1);

        game.towerPlacedCounts.rapid = 4;
        expect(game.getNextTowerLevel('rapid')).toBe(1);

        game.towerPlacedCounts.rapid = 5;
        expect(game.getNextTowerLevel('rapid')).toBe(2);

        game.towerPlacedCounts.rapid = 9;
        expect(game.getNextTowerLevel('rapid')).toBe(2);

        game.towerPlacedCounts.rapid = 10;
        expect(game.getNextTowerLevel('rapid')).toBe(3);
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

    it('sky bomber homes toward the nearest tower', () => {
        const tower = { x: 100, y: 0 };
        const game = { wave: 1, deltaTime: 16, speedMultiplier: 1, towers: [tower], time: 0 };
        const bomber = new Enemy('sky_bomber', CONFIG.DEFAULT_PATH_POINTS, game);
        bomber.x = 0;
        bomber.y = 0;
        bomber.update(game);
        expect(bomber.x).toBeGreaterThan(0);
        expect(bomber.y).toBe(0);
    });
});
