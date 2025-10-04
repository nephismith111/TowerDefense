import { CONFIG } from '../config.js';
import { Logger } from '../core/logger.js';
import { Tower } from '../entities/tower.js';
import { Enemy } from '../entities/enemy.js';
import { getGame, setGame } from './global-game.js';
import { TEXTURES } from '../textures.js';

const FRAME_MS = 16;

export class GameState {
  constructor({
    documentRef = (typeof document !== 'undefined' ? document : null),
    canvas,
    context,
    random = Math.random,
    pathGenerator = CONFIG.generatePath,
    path
  } = {}) {
    this.document = documentRef;
    this.canvas = canvas || this.document?.getElementById('gameCanvas');
    if (!this.canvas) {
      throw new Error('Game canvas not found. Ensure the DOM is ready or provide a canvas element.');
    }

    this.ctx = context || this.canvas.getContext('2d');
    this.random = random;
    const pathSource = Array.isArray(path)
      ? path
      : (typeof pathGenerator === 'function'
          ? pathGenerator({ random })
          : CONFIG.DEFAULT_PATH_POINTS);
    this.path = pathSource.map((point) => ({ ...point }));
    this.money = CONFIG.INITIAL_MONEY;
    this.flashEffects = [];
    this.destroyerProjectiles = [];
    this.powerups = {
      rate: { count: 0, cost: 300, multiplier: 1, step: 0.1 },
      range: { count: 0, cost: 525, multiplier: 1, step: 0.1 },
      power: { count: 0, cost: 800, multiplier: 1, step: 0.1 },
      velocity: { count: 0, cost: 450, multiplier: 1, step: 0.1 }
    };
    this.speedMultiplier = 1;
    this.projectileSpeedMultiplier = 1;
    this.towerCounts = {};
    this.lives = CONFIG.INITIAL_LIVES;
    this.wave = 1;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.selectedTower = null;
    this.waveInProgress = false;
    this.enemiesSpawned = 0;
    this.maxEnemiesPerWave = CONFIG.MAX_ENEMIES_PER_WAVE;
    this.spawnInterval = CONFIG.ENEMY_SPAWN_INTERVAL;
    this.spawnAccumulator = 0;
    this.gameOver = false;
    this.lastUpdateTime = Date.now();
    this.deltaTime = 0;
    this.time = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.poofs = [];
    this.canSeeInvisible = false;
    this.destroyersSpawnedThisWave = false;

    this.initializeTowerCounts();
    this.initializeTowerSelection();
    this.initializePowerups();
    this.initializeEventHandlers();

    Logger.info('Game state initialized');
  }

  initializeTowerCounts() {
    Object.keys(CONFIG.TOWER_TYPES).forEach((type) => {
      this.towerCounts[type.toLowerCase()] = 0;
    });
  }

  initializePowerups() {
    ['Rate', 'Range', 'Power', 'Velocity'].forEach((type) => {
      const btn = this.document?.getElementById(`boost${type}`);
      if (!btn) return;
      btn.onclick = () => this.purchasePowerup(type.toLowerCase());
    });
  }

  initializeTowerSelection() {
    if (!this.document) return;
    const towerSelection = this.document.getElementById('towerSelection');
    const enemyLegend = this.document.querySelector('.legend-grid');
    if (!towerSelection || !enemyLegend) return;

    towerSelection.innerHTML = '';
    enemyLegend.innerHTML = '';

    Object.entries(CONFIG.TOWER_TYPES)
      .sort((a, b) => a[1].cost - b[1].cost)
      .forEach(([key, tower]) => {
        const button = this.document.createElement('button');
        if (tower.special) {
          button.classList.add(`tower-${tower.special}`);
        }

        const colorDiv = this.document.createElement('div');
        colorDiv.className = 'tower-color';
        colorDiv.style.backgroundColor = tower.color;
        const towerTexture = TEXTURES.TOWER_PATTERNS[key] || TEXTURES.TOWER_PATTERNS.DEFAULT;
        if (towerTexture) {
          colorDiv.style.backgroundImage = towerTexture;
          colorDiv.style.backgroundSize = '160% 160%';
        }

        const nameDiv = this.document.createElement('div');
        nameDiv.className = 'tower-name';
        nameDiv.textContent = tower.name;

        const costDiv = this.document.createElement('div');
        costDiv.className = 'tower-cost';
        costDiv.textContent = `$${tower.cost}`;

        if (tower.special) {
          const specialDiv = this.document.createElement('div');
          specialDiv.className = 'tower-special';
          specialDiv.textContent = `⚡ ${tower.special}`;
          button.appendChild(specialDiv);
        }

        button.appendChild(colorDiv);
        button.appendChild(nameDiv);
        button.appendChild(costDiv);

        if (tower.maxCount) {
          const countDiv = this.document.createElement('div');
          countDiv.className = 'tower-count';
          countDiv.textContent = `${this.towerCounts[tower.id] || 0}/${tower.maxCount}`;
          button.appendChild(countDiv);
        }

        button.onclick = () => this.selectTower(tower.id);
        towerSelection.appendChild(button);
      });

    Object.entries(CONFIG.ENEMY_TYPES).forEach(([key, enemy]) => {
      const enemyDiv = this.document.createElement('div');
      enemyDiv.className = 'enemy-type';

      const colorDiv = this.document.createElement('div');
      colorDiv.className = 'enemy-color';
      colorDiv.style.backgroundColor = enemy.color;
      const enemyTexture = TEXTURES.ENEMY_PATTERNS[key] || TEXTURES.ENEMY_PATTERNS.DEFAULT;
      if (enemyTexture) {
        colorDiv.style.backgroundImage = enemyTexture;
        colorDiv.style.backgroundSize = '140% 140%';
      }

      const infoDiv = this.document.createElement('div');
      infoDiv.className = 'enemy-info';
      infoDiv.textContent = enemy.description;

      enemyDiv.appendChild(colorDiv);
      enemyDiv.appendChild(infoDiv);
      enemyLegend.appendChild(enemyDiv);
    });
  }

  initializeEventHandlers() {
    const speedControl = this.document?.getElementById('gameSpeed');
    if (speedControl) {
      speedControl.addEventListener('change', (e) => {
        this.speedMultiplier = parseFloat(e.target.value);
        Logger.info(`Game speed set to ${this.speedMultiplier}x`);
      });
    }

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;
    });

    this.canvas.addEventListener('click', (e) => {
      if (!this.selectedTower) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const gridX = Math.floor(x / CONFIG.GRID_SIZE) * CONFIG.GRID_SIZE + CONFIG.GRID_SIZE / 2;
      const gridY = Math.floor(y / CONFIG.GRID_SIZE) * CONFIG.GRID_SIZE + CONFIG.GRID_SIZE / 2;

      if (!this.isValidTowerPosition(gridX, gridY)) {
        Logger.warn('Cannot place tower on the path');
        return;
      }

      const towerConfig = CONFIG.TOWER_TYPES[this.selectedTower.toUpperCase()];
      if (!towerConfig) return;
      if (this.money < towerConfig.cost) {
        Logger.warn('Not enough money to place this tower');
        return;
      }

      this.towerCounts[this.selectedTower] = this.towerCounts[this.selectedTower] || 0;
      if (towerConfig.maxCount && this.towerCounts[this.selectedTower] >= towerConfig.maxCount) {
        Logger.warn(`Cannot place more than ${towerConfig.maxCount} ${this.selectedTower} towers`);
        return;
      }

      try {
        const tower = new Tower(gridX, gridY, this.selectedTower);
        const baseConfig = CONFIG.TOWER_TYPES[tower.id.toUpperCase()];
        tower.fireRate = baseConfig.fireRate / this.powerups.rate.multiplier;
        tower.range = baseConfig.range * this.powerups.range.multiplier;
        tower.damage = baseConfig.damage * this.powerups.power.multiplier;
        this.towers.push(tower);
        this.money -= towerConfig.cost;
        this.towerCounts[this.selectedTower] += 1;
        Logger.info(`Placed ${this.selectedTower} tower at (${gridX}, ${gridY})`);
      } catch (error) {
        Logger.error(error.message);
      }
    });
  }

  purchasePowerup(type) {
    const powerup = this.powerups[type];
    if (!powerup || powerup.count >= 10000) return;
    if (this.money < powerup.cost) return;

    this.money -= powerup.cost;
    powerup.count += 1;
    const step = powerup.step ?? 0.1;
    powerup.multiplier = 1 + powerup.count * step;

    this.towers.forEach((tower) => {
      const config = CONFIG.TOWER_TYPES[tower.id.toUpperCase()];
      switch (type) {
        case 'rate':
          tower.fireRate = config.fireRate / this.powerups.rate.multiplier;
          break;
        case 'range':
          tower.range = config.range * this.powerups.range.multiplier;
          break;
        case 'power':
          tower.damage = config.damage * this.powerups.power.multiplier;
          break;
        case 'velocity':
          this.projectileSpeedMultiplier = this.powerups.velocity.multiplier;
          break;
        default:
          break;
      }
    });

    const buttonId = `boost${type.charAt(0).toUpperCase() + type.slice(1)}`;
    const countElement = this.document?.querySelector(`#${buttonId} .powerup-count`);
    if (countElement) {
      countElement.textContent = `${powerup.count}/1000`;
    }

    Logger.info(`Purchased ${type} powerup (${powerup.count}/1000)`);
  }

  selectTower(towerId) {
    const towerConfig = CONFIG.TOWER_TYPES[towerId.toUpperCase()];
    if (!towerConfig) return;
    if (this.money >= towerConfig.cost) {
      this.selectedTower = towerId;
      Logger.info(`Selected ${towerId} tower`);
    } else {
      Logger.warn('Not enough money for this tower');
    }
  }

  update() {
    if (this.gameOver) return;

    const now = Date.now();
    const rawDelta = now - this.lastUpdateTime;
    this.lastUpdateTime = now;

    this.deltaTime = rawDelta * this.speedMultiplier;
    this.time += this.deltaTime;
    this.spawnAccumulator += this.deltaTime;

    while (this.enemiesSpawned < this.maxEnemiesPerWave && this.spawnAccumulator >= this.spawnInterval) {
      this.spawnEnemy();
      this.spawnAccumulator -= this.spawnInterval;
    }

    this.enemies = this.enemies.filter((enemy) => {
      const reachedEnd = enemy.update(this);
      if (reachedEnd) {
        this.lives -= 1;
        Logger.warn(`Enemy reached end! Lives: ${this.lives}`);
        this.displayPoof(enemy.x, enemy.y);
        return false;
      }

      if (enemy.special === 'destroy') {
        if (typeof enemy.lastShot === 'undefined') {
          enemy.lastShot = 0;
        }

        const fireRate = 5000 * (1 / (1 + Math.log(this.wave) / 4));
        const projectileSpeed = CONFIG.ENEMY_TYPES.DESTROYER.projectileSpeed * (1 + Math.log(this.wave) / 3);

        if (this.time - enemy.lastShot >= fireRate) {
          const sortedTowers = [...this.towers].sort((a, b) => {
            const distA = Math.hypot(a.x - enemy.x, a.y - enemy.y);
            const distB = Math.hypot(b.x - enemy.x, b.y - enemy.y);
            return distA - distB;
          });
          const candidateCount = Math.min(3, sortedTowers.length);
          const candidates = sortedTowers.slice(0, candidateCount);
          let targetTower = null;
          if (candidates.length > 0) {
            targetTower = candidates[Math.floor(this.random() * candidates.length)];
          } else if (this.towers.length > 0) {
            targetTower = this.towers[Math.floor(this.random() * this.towers.length)];
          }

          if (targetTower) {
            const projectile = {
              x: enemy.x,
              y: enemy.y,
              targetX: targetTower.x,
              targetY: targetTower.y,
              speed: projectileSpeed,
              color: '#ff0000'
            };
            this.destroyerProjectiles.push(projectile);
          }

          enemy.lastShot = this.time;
        }
      }
      if (enemy.health <= 0) {
        this.money += enemy.value;
        if (enemy.special === 'explode') {
          this.flashEffects.push({
            x: enemy.x,
            y: enemy.y,
            startTime: this.time,
            duration: 1000,
            radius: enemy.explosionRadius,
            color: '#ff6b6b'
          });
          this.towers = this.towers.filter((tower) => {
            const dist = Math.hypot(tower.x - enemy.x, tower.y - enemy.y);
            if (dist <= enemy.explosionRadius) {
              const towerType = tower.id.toLowerCase();
              if (this.towerCounts[towerType] > 0) {
                this.towerCounts[towerType] -= 1;
              }
              return false;
            }
            return true;
          });
          this.displayCustomPoof(enemy.x, enemy.y, 'POP!');
        } else {
          this.displayPoof(enemy.x, enemy.y);
        }
        return false;
      }
      return true;
    });

    this.towers.forEach((tower) => tower.update(this, this.enemies, this.projectiles));
    this.projectiles = this.projectiles.filter((proj) => !proj.update(this));
    this.destroyerProjectiles = this.destroyerProjectiles.filter((proj) => this.updateDestroyerProjectile(proj));

    if (this.lives <= 0) {
      this.gameOver = true;
      Logger.info('Game Over!');
      const win = this.document?.defaultView;
      win?.alert?.('Game Over!');
    }

    if (this.enemiesSpawned >= this.maxEnemiesPerWave && this.enemies.length === 0) {
      this.wave += 1;
      this.enemiesSpawned = 0;
      this.spawnAccumulator = 0;
      this.destroyersSpawnedThisWave = false;
      this.maxEnemiesPerWave = Math.ceil(this.maxEnemiesPerWave * 1.0);
      Logger.info(`Wave ${this.wave} starting`);
    }

    this.updateUI();
  }

  updateDestroyerProjectile(projectile) {
    const dx = projectile.targetX - projectile.x;
    const dy = projectile.targetY - projectile.y;
    const dist = Math.hypot(dx, dy);
    const step = projectile.speed * (this.deltaTime / FRAME_MS);

    if (dist <= step || dist === 0) {
      this.towers = this.towers.filter((tower) => {
        if (tower.x === projectile.targetX && tower.y === projectile.targetY) {
          Logger.warn('Destroyer projectile destroyed a tower!');
          this.displayPoof(tower.x, tower.y);
          this.flashEffects.push({
            x: tower.x,
            y: tower.y,
            startTime: this.time,
            duration: 500,
            radius: 30
          });
          const towerType = tower.id.toLowerCase();
          if (this.towerCounts[towerType] > 0) {
            this.towerCounts[towerType] -= 1;
          }
          return false;
        }
        return true;
      });
      return false;
    }

    projectile.x += (dx / dist) * step;
    projectile.y += (dy / dist) * step;
    return true;
  }

  spawnEnemy() {
    if (this.wave >= CONFIG.ENEMY_TYPES.DESTROYER.minWave && !this.destroyersSpawnedThisWave) {
      const destroyersToSpawn = this.wave - CONFIG.ENEMY_TYPES.DESTROYER.minWave + 1;
      for (let i = 0; i < destroyersToSpawn; i += 1) {
        this.enemies.push(new Enemy('DESTROYER', this.path, this));
        this.enemiesSpawned += 1;
      }
      this.destroyersSpawnedThisWave = true;
      Logger.debug(`Spawned ${destroyersToSpawn} Destroyers in wave ${this.wave}`);
      return;
    }

    const availableTypes = Object.entries(CONFIG.ENEMY_TYPES)
      .filter(([type, config]) => config.minWave <= this.wave && type !== 'DESTROYER')
      .map(([type]) => type);

    const weights = availableTypes.map((type) => {
      const config = CONFIG.ENEMY_TYPES[type];
      const waveDiff = this.wave - config.minWave;
      return Math.max(0, 10 - waveDiff);
    });

    const totalWeight = weights.reduce((acc, weight) => acc + weight, 0);
    let random = this.random() * totalWeight;
    let selectedType = availableTypes[0];
    for (let i = 0; i < weights.length; i += 1) {
      random -= weights[i];
      if (random <= 0) {
        selectedType = availableTypes[i];
        break;
      }
    }

    this.enemies.push(new Enemy(selectedType, this.path, this));
    this.enemiesSpawned += 1;
    Logger.debug(`Spawned ${selectedType} enemy in wave ${this.wave}`);
  }

  isValidTowerPosition(x, y) {
    for (let i = 0; i < this.path.length - 1; i += 1) {
      const start = this.path[i];
      const end = this.path[i + 1];
      const dist = this.pointToSegmentDistance({ x, y }, start, end);
      if (dist < CONFIG.GRID_SIZE / 2) {
        return false;
      }
    }
    return true;
  }

  pointToSegmentDistance(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    let t = ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;
    t = Math.max(0, Math.min(1, t));
    const projection = { x: start.x + t * dx, y: start.y + t * dy };
    return Math.hypot(point.x - projection.x, point.y - projection.y);
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let x = 0; x < this.canvas.width; x += CONFIG.GRID_SIZE) {
      for (let y = 0; y < this.canvas.height; y += CONFIG.GRID_SIZE) {
        ctx.strokeStyle = '#2f3640';
        ctx.strokeRect(x, y, CONFIG.GRID_SIZE, CONFIG.GRID_SIZE);
      }
    }

    ctx.fillStyle = '#2f3542';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.beginPath();
    ctx.moveTo(this.path[0].x, this.path[0].y);
    this.path.forEach((point) => {
      ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = '#576574';
    ctx.lineWidth = 30;
    ctx.stroke();
    ctx.lineWidth = 1;

    this.towers.forEach((tower) => tower.draw(ctx, this));
    this.enemies.forEach((enemy) => enemy.draw(ctx, this));
    this.projectiles.forEach((proj) => proj.draw(ctx));

    this.destroyerProjectiles.forEach((proj) => {
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = proj.color;
      ctx.fill();
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    if (this.selectedTower) {
      const mouseX = Math.floor(this.mouseX / CONFIG.GRID_SIZE) * CONFIG.GRID_SIZE + CONFIG.GRID_SIZE / 2;
      const mouseY = Math.floor(this.mouseY / CONFIG.GRID_SIZE) * CONFIG.GRID_SIZE + CONFIG.GRID_SIZE / 2;
      const towerConfig = CONFIG.TOWER_TYPES[this.selectedTower.toUpperCase()];
      ctx.beginPath();
      ctx.arc(mouseX, mouseY, towerConfig.range, 0, Math.PI * 2);
      ctx.strokeStyle = `${towerConfig.color}88`;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(mouseX, mouseY, 15, 0, Math.PI * 2);
      ctx.fillStyle = `${towerConfig.color}88`;
      ctx.fill();
    }

    this.drawPoofs();
    this.updateFlashEffects();
  }

  updateFlashEffects() {
    this.flashEffects = this.flashEffects.filter((flash) => {
      const elapsed = this.time - flash.startTime;
      if (elapsed > flash.duration) return false;
      const progress = elapsed / flash.duration;
      const alpha = 1 - progress;
      const radius = flash.radius * (1 + progress);
      this.ctx.beginPath();
      this.ctx.arc(flash.x, flash.y, radius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(${flash.color || '255, 0, 0'}, ${alpha * 0.5})`;
      this.ctx.fill();
      return true;
    });
  }

  updateUI() {
    const moneyEl = this.document?.getElementById('money');
    if (moneyEl) moneyEl.textContent = Math.floor(this.money);
    const livesEl = this.document?.getElementById('lives');
    if (livesEl) livesEl.textContent = this.lives;
    const waveEl = this.document?.getElementById('wave');
    if (waveEl) waveEl.textContent = this.wave;

    Object.keys(CONFIG.TOWER_TYPES).forEach((type) => {
      const selectorIndex = Object.keys(CONFIG.TOWER_TYPES).indexOf(type) + 1;
      const countElement = this.document?.querySelector(`#towerSelection button:nth-child(${selectorIndex}) .tower-count`);
      if (countElement) {
        const towerType = type.toLowerCase();
        const maxCount = CONFIG.TOWER_TYPES[type].maxCount;
        countElement.textContent = `${this.towerCounts[towerType] || 0}/${maxCount}`;
      }
    });
  }

  displayPoof(x, y) {
    this.displayCustomPoof(x, y, 'Poof!');
  }

  displayCustomPoof(x, y, text) {
    this.poofs.push({ x, y, time: this.time, text });
  }

  drawPoofs() {
    this.poofs = this.poofs.filter((poof) => {
      const elapsed = this.time - poof.time;
      if (elapsed > 1000) return false;
      this.ctx.fillStyle = `rgba(255, 255, 255, ${1 - elapsed / 1000})`;
      this.ctx.font = '20px Arial';
      const text = poof.text || 'Poof!';
      this.ctx.fillText(text, poof.x - 20, poof.y - elapsed / 10);
      return true;
    });
  }
}

export const createGame = (options = {}) => {
  const state = new GameState(options);
  setGame(state);
  return state;
};

export const runGameLoop = (state, frameRequester) => {
  const requestFrame = frameRequester || (typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : (fn) => setTimeout(fn, FRAME_MS));

  const step = () => {
    state.update();
    state.draw();
    if (!state.gameOver) {
      requestFrame(step);
    }
  };

  step();
};
