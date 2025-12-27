import { CONFIG } from '../config.js';
import { Logger } from '../core/logger.js';
import { Tower } from '../entities/tower.js';
import { Enemy } from '../entities/enemy.js';
import { getGame, setGame } from './global-game.js';
import { TEXTURES } from '../textures.js';
import { ENEMY_QUEUE_CONFIG, ENEMY_UPGRADES, AUTO_WAVE_CONFIG, ENEMY_INCOME_CONFIG, ENEMY_HOTKEYS, ENEMY_SPECIAL_KEYS } from '../constants/enemyControls.js';
import { createStripedPattern } from '../utils/graphics.js';
import { attachEnemyControls } from '../input/enemy-controller.js';
import { DEFENDER_BOUNTY } from '../balance.js';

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

    this.enemyBudget = ENEMY_INCOME_CONFIG.baseBudget;
    this.enemyIncomeRate = ENEMY_INCOME_CONFIG.incomePerSecond;
    this.enemyIncomeGrowth = ENEMY_INCOME_CONFIG.perWaveGrowth;
    this.enemyModifiers = { speed: 1, health: 1 };
    this.enemyUpgrades = Object.keys(ENEMY_UPGRADES).reduce((acc, key) => {
      acc[key] = 0;
      return acc;
    }, {});
    this.enemyQueue = [];
    this.enemyQueueLimit = ENEMY_QUEUE_CONFIG.maxSize;
    this.enemyAutoWave = { lastUsedAt: -Infinity };
    this.enemyCostModifier = 1;
    this.enemyWaveCounts = {};
    this.towerCostModifier = 1;
    this.waveEnemyCap = 100;
    this.waveDurationMs = 60000;
    this.waveEnemyQueued = 0;
    this.waveExpired = false;
    this.waveStartTime = 0;
    this.waveActive = false;
    this.backgroundPattern = null;
    this.pathPattern = null;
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
    this.maxEnemiesPerWave = 0;
    this.spawnInterval = ENEMY_QUEUE_CONFIG.spawnIntervalMs || CONFIG.ENEMY_SPAWN_INTERVAL;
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
    this.initializeEnemyOverlay();
    this.initializeEventHandlers();
    attachEnemyControls(this.document);

    Logger.info('Game state initialized');
    this.waveStartTime = this.time;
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

  initializeEnemyOverlay() {
    if (!this.document) return;
    const queueLimit = this.document.getElementById('enemyQueueLimit');
    if (queueLimit) {
      queueLimit.textContent = String(this.waveEnemyCap);
    }
    const queueLen = this.document.getElementById('enemyQueueLength');
    if (queueLen) queueLen.textContent = '0';
    const waveTimer = this.document.getElementById('enemyWaveTimer');
    if (waveTimer) waveTimer.textContent = `${(this.waveDurationMs / 1000).toFixed(1)}s`;

    const keyList = this.document.getElementById('enemyKeyList');
    if (keyList) {
      keyList.innerHTML = '';
      Object.entries(ENEMY_HOTKEYS).forEach(([key, type]) => {
        const cost = this.getEnemyPurchaseCost(type);
        const minWave = CONFIG.ENEMY_TYPES[type]?.minWave ?? 1;
        const item = this.document.createElement('div');
        item.className = 'key-card';
        item.dataset.enemyType = type;
        item.dataset.minWave = String(minWave);
        item.innerHTML = `
          <span class="keycap">${key}</span>
          <div class="key-meta">
            <span class="key-label">${type.toLowerCase()}</span>
            <span class="key-cost" data-role="cost">$${cost}</span>
          </div>`;
        keyList.appendChild(item);
      });
      Object.values(ENEMY_SPECIAL_KEYS).forEach(({ key, type }) => {
        const cost = this.getEnemyPurchaseCost(type);
        const minWave = CONFIG.ENEMY_TYPES[type]?.minWave ?? 1;
        const item = this.document.createElement('div');
        item.className = 'key-card';
        item.dataset.enemyType = type;
        item.dataset.minWave = String(minWave);
        item.innerHTML = `
          <span class="keycap">${key.toUpperCase()}</span>
          <div class="key-meta">
            <span class="key-label">${type.toLowerCase()}</span>
            <span class="key-cost" data-role="cost">$${cost}</span>
          </div>`;
        keyList.appendChild(item);
      });
    }

    const upgradeList = this.document.getElementById('enemyUpgradeList');
    if (upgradeList) {
      upgradeList.innerHTML = '';
      Object.entries(ENEMY_UPGRADES).forEach(([id, details]) => {
        const item = this.document.createElement('div');
        item.className = 'key-card';
        item.dataset.upgradeId = id;
        const firstCost = details.costs?.[0];
        const formattedCost = Number.isFinite(firstCost) ? `$${firstCost}` : 'Max';
        item.innerHTML = `
          <span class="keycap">${details.key.toUpperCase()}</span>
          <div class="key-meta">
            <span class="key-label">${details.label}</span>
            <span class="key-cost" data-role="cost">${formattedCost}</span>
            <span class="key-level" data-role="level">Lvl 0</span>
          </div>`;
        upgradeList.appendChild(item);
      });
    }

    const autoWaveKey = this.document.getElementById('enemyAutoWaveKey');
    if (autoWaveKey) {
      autoWaveKey.textContent = AUTO_WAVE_CONFIG.keyCode === 'Space' ? 'Space' : AUTO_WAVE_CONFIG.keyCode;
    }
    const autoWaveCost = this.document.getElementById('enemyAutoWaveCost');
    if (autoWaveCost) {
      autoWaveCost.textContent = `$${AUTO_WAVE_CONFIG.cost}`;
    }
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
        button.dataset.towerId = key;
        const minWave = tower.minWave ?? 1;
        button.dataset.minWave = String(minWave);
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
        costDiv.dataset.role = 'tower-cost';
        costDiv.dataset.baseCost = String(tower.cost);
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

        const lockDiv = this.document.createElement('div');
        lockDiv.className = 'tower-lock';
        lockDiv.dataset.role = 'tower-lock';
        lockDiv.textContent = `Wave ${minWave}`;
        lockDiv.hidden = this.wave >= minWave;
        button.appendChild(lockDiv);

        if (tower.maxCount) {
          const countDiv = this.document.createElement('div');
          countDiv.className = 'tower-count';
          countDiv.textContent = `${this.towerCounts[tower.id] || 0}/${tower.maxCount}`;
          button.appendChild(countDiv);
        }

        button.onclick = () => this.selectTower(tower.id);
        if (this.wave < minWave) {
          button.classList.add('locked');
        }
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

      const selectedId = this.selectedTower.toUpperCase();
      const towerConfig = CONFIG.TOWER_TYPES[selectedId];
      if (!towerConfig) return;
      const purchaseCost = this.getTowerCost(selectedId);
      if (this.money < purchaseCost) {
        Logger.warn('Not enough money to place this tower');
        return;
      }

      const towerKey = this.selectedTower;
      this.towerCounts[towerKey] = this.towerCounts[towerKey] || 0;
      if (towerConfig.maxCount && this.towerCounts[towerKey] >= towerConfig.maxCount) {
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
        this.money -= purchaseCost;
        this.towerCounts[towerKey] += 1;
        Logger.info(`Placed ${this.selectedTower} tower at (${gridX}, ${gridY})`);
      } catch (error) {
        Logger.error(error.message);
      }
    });

    const advanceWaveButton = this.document?.getElementById('advanceWaveButton');
    if (advanceWaveButton) {
      advanceWaveButton.addEventListener('click', () => {
        if (this.advanceWaveManually()) {
          advanceWaveButton.classList.add('flash');
          setTimeout(() => advanceWaveButton.classList.remove('flash'), 250);
        }
      });
    }
  }

  purchasePowerup(type) {
    const powerup = this.powerups[type];
    if (!powerup || powerup.count >= 10000) return;
    const currentCost = Math.ceil(powerup.cost);
    if (this.money < currentCost) return;

    this.money -= currentCost;
    powerup.count += 1;
    const step = powerup.step ?? 0.1;
    powerup.multiplier = 1 + powerup.count * step;

    const towerCostBump = 1 + step * (type === 'velocity' ? 0.18 : 0.25);
    this.towerCostModifier *= towerCostBump;
    const nextCostFactor = 1 + step * 0.4;
    powerup.cost = Math.ceil(powerup.cost * nextCostFactor + 1);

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
      countElement.textContent = `${powerup.count}`;
    }

    Logger.info(`Purchased ${type} powerup (${powerup.count})`);
    this.updateUI();
  }

  selectTower(towerId) {
    const towerConfig = CONFIG.TOWER_TYPES[towerId.toUpperCase()];
    if (!towerConfig) return;
    const minWave = towerConfig.minWave ?? 1;
    if (this.wave < minWave) {
      Logger.warn(`${towerId} unlocks at wave ${minWave}`);
      return;
    }
    const purchaseCost = this.getTowerCost(towerId.toUpperCase());
    if (this.money >= purchaseCost) {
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
    this.updateEnemyEconomy();

    if (!this.waveExpired && this.time - this.waveStartTime >= this.waveDurationMs) {
      this.waveExpired = true;
      Logger.info('Wave timer expired');
    }

    while (this.spawnAccumulator >= this.spawnInterval) {
      if (this.enemiesSpawned >= this.maxEnemiesPerWave) {
        this.spawnAccumulator = 0;
        break;
      }
      const spawned = this.spawnEnemy();
      if (!spawned) {
        break;
      }
      this.spawnAccumulator -= this.spawnInterval;
    }

    this.enemies = this.enemies.filter((enemy) => {
      const reachedEnd = enemy.update(this);
      if (reachedEnd) {
        this.lives -= 1;
        Logger.warn(`Enemy reached end! Lives: ${this.lives}`);
        this.displayPoof(enemy.x, enemy.y);
        this.enemyBudget += enemy.value * ENEMY_INCOME_CONFIG.escapeBonusMultiplier;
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

    const waveHardLimitReached = this.waveEnemyQueued >= this.waveEnemyCap || this.waveExpired;
    if (this.waveActive && this.enemies.length === 0 && this.enemyQueue.length === 0 &&
        (this.enemiesSpawned >= this.maxEnemiesPerWave || waveHardLimitReached)) {
      this.wave += 1;
      this.enemiesSpawned = 0;
      this.spawnAccumulator = 0;
      this.destroyersSpawnedThisWave = false;
      this.resetEnemyWaveCounts();
      if (!ENEMY_INCOME_CONFIG.capWave || this.wave < ENEMY_INCOME_CONFIG.capWave) {
        this.enemyIncomeRate *= this.enemyIncomeGrowth;
        this.enemyBudget += this.enemyIncomeRate * 0.5;
      } else {
        this.enemyIncomeRate = 0;
      }
      const bounty = Math.floor(DEFENDER_BOUNTY.base + (this.wave - 1) * DEFENDER_BOUNTY.perWave);
      this.money += bounty;
      Logger.info(`Wave ${this.wave} starting — tower bounty +$${bounty}`);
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
    if (this.enemyQueue.length > 0) {
      const nextEnemy = this.enemyQueue.shift();
      this.enemies.push(new Enemy(nextEnemy.type, this.path, this));
      this.enemiesSpawned += 1;
      Logger.debug(`Queued ${nextEnemy.type} enemy deployed`);
      return true;
    }

    this.spawnAccumulator = 0;
    return false;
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

    if (!this.backgroundPattern) {
      this.backgroundPattern = createStripedPattern(ctx, '#262f3a', '#1e252f');
    }
    if (this.backgroundPattern) {
      ctx.fillStyle = this.backgroundPattern;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      gradient.addColorStop(0, '#1f2731');
      gradient.addColorStop(1, '#131920');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    for (let x = 0; x < this.canvas.width; x += CONFIG.GRID_SIZE) {
      for (let y = 0; y < this.canvas.height; y += CONFIG.GRID_SIZE) {
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.strokeRect(x, y, CONFIG.GRID_SIZE, CONFIG.GRID_SIZE);
      }
    }

    ctx.beginPath();
    ctx.moveTo(this.path[0].x, this.path[0].y);
    this.path.forEach((point) => {
      ctx.lineTo(point.x, point.y);
    });
    if (!this.pathPattern) {
      this.pathPattern = createStripedPattern(ctx, '#4b5560', '#3a424d');
    }
    ctx.strokeStyle = this.pathPattern || '#4b5560';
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

    const enemyBudgetEl = this.document?.getElementById('enemyBudget');
    if (enemyBudgetEl) enemyBudgetEl.textContent = Math.floor(this.enemyBudget);
    const enemyQueueEl = this.document?.getElementById('enemyQueueCount');
    if (enemyQueueEl) enemyQueueEl.textContent = this.waveEnemyQueued;
    const enemyQueueLimitEl = this.document?.getElementById('enemyQueueLimit');
    if (enemyQueueLimitEl) enemyQueueLimitEl.textContent = this.waveEnemyCap;
    const enemyQueueLengthEl = this.document?.getElementById('enemyQueueLength');
    if (enemyQueueLengthEl) enemyQueueLengthEl.textContent = this.enemyQueue.length;

    const autoWaveStatus = this.document?.getElementById('enemyAutoWaveStatus');
    if (autoWaveStatus) {
      const remaining = Math.max(0, (AUTO_WAVE_CONFIG.cooldownMs - (this.time - this.enemyAutoWave.lastUsedAt)) / 1000);
      autoWaveStatus.textContent = remaining > 0 ? `${remaining.toFixed(1)}s` : 'Ready';
      autoWaveStatus.classList.toggle('cooldown', remaining > 0);
    }

    const waveTimerEl = this.document?.getElementById('enemyWaveTimer');
    if (waveTimerEl) {
      const remaining = Math.max(0, (this.waveDurationMs - (this.time - this.waveStartTime)) / 1000);
      waveTimerEl.textContent = `${remaining.toFixed(1)}s`;
      waveTimerEl.classList.toggle('cooldown', remaining <= 5);
    }

    const upgradeList = this.document?.getElementById('enemyUpgradeList');
    if (upgradeList) {
      Object.entries(ENEMY_UPGRADES).forEach(([id, details]) => {
        const card = upgradeList.querySelector(`[data-upgrade-id="${id}"]`);
        if (!card) return;
        const levelSpan = card.querySelector('[data-role="level"]');
        const costSpan = card.querySelector('[data-role="cost"]');
        const level = this.enemyUpgrades[id] || 0;
        if (levelSpan) levelSpan.textContent = `Lvl ${level}`;
        if (costSpan) {
          const nextCost = details.costs?.[level];
          costSpan.textContent = Number.isFinite(nextCost) ? `$${nextCost}` : 'Max';
        }
      });
    }

    Object.keys(CONFIG.TOWER_TYPES).forEach((typeKey) => {
      const button = this.document?.querySelector(`#towerSelection button[data-tower-id="${typeKey}"]`);
      if (!button) return;
      const towerType = typeKey.toLowerCase();
      const towerConfig = CONFIG.TOWER_TYPES[typeKey];
      const maxCount = towerConfig.maxCount;
      const minWave = Number(button.dataset.minWave || towerConfig.minWave || 1);
      const unlocked = this.wave >= minWave;
      const currentCost = this.getTowerCost(typeKey);
      const costLabel = button.querySelector('[data-role="tower-cost"]');
      if (costLabel) {
        costLabel.textContent = unlocked ? `$${currentCost}` : `Wave ${minWave}`;
      }
      const lockBadge = button.querySelector('[data-role="tower-lock"]');
      if (lockBadge) {
        lockBadge.hidden = unlocked;
        if (!unlocked) {
          lockBadge.textContent = `Wave ${minWave}`;
        }
      }
      button.classList.toggle('locked', !unlocked);
      const countElement = button.querySelector('.tower-count');
      if (countElement) {
        countElement.textContent = `${this.towerCounts[towerType] || 0}/${maxCount}`;
      }
      button.disabled = !unlocked || this.money < currentCost;
    });

    const enemyKeyList = this.document?.getElementById('enemyKeyList');
    if (enemyKeyList) {
      enemyKeyList.querySelectorAll('[data-enemy-type]').forEach((card) => {
        const type = card.dataset.enemyType;
        const costSpan = card.querySelector('[data-role="cost"]');
        const minWave = Number(card.dataset.minWave || 1);
        const locked = this.wave < minWave || this.waveEnemyQueued >= this.waveEnemyCap || this.waveExpired;
        card.classList.toggle('locked', locked);
        if (type && costSpan) {
          costSpan.textContent = this.wave < minWave ? `Wave ${minWave}` : `$${this.getEnemyPurchaseCost(type)}`;
        }
      });
    }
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

  getEnemyPurchaseCost(type) {
    const enemyConfig = CONFIG.ENEMY_TYPES[type];
    if (!enemyConfig) return 0;
    return Math.ceil(enemyConfig.cost * this.enemyCostModifier);
  }

  getEnemyWaveLimit(type) {
    const enemyConfig = CONFIG.ENEMY_TYPES[type];
    if (!enemyConfig) return Infinity;
    const base = enemyConfig.maxPerWaveBase ?? Infinity;
    if (!Number.isFinite(base)) return Infinity;
    const growth = enemyConfig.maxPerWaveGrowth ?? 1;
    const effectiveWave = Math.max(0, this.wave - enemyConfig.minWave);
    return Math.max(0, Math.ceil(base * Math.pow(growth, effectiveWave)));
  }

  resetEnemyWaveCounts() {
    this.enemyWaveCounts = {};
    this.maxEnemiesPerWave = 0;
    this.waveEnemyQueued = 0;
    this.waveExpired = false;
    this.waveStartTime = this.time;
    this.waveActive = false;
  }

  getTowerCost(towerId) {
    const config = CONFIG.TOWER_TYPES[towerId.toUpperCase()];
    if (!config) return Infinity;
    return Math.ceil(config.cost * this.towerCostModifier);
  }

  enqueueEnemyByType(type) {
    if (!CONFIG.ENEMY_TYPES[type]) return false;
    if (this.waveExpired) {
      Logger.warn('Wave has expired');
      return false;
    }
    const config = CONFIG.ENEMY_TYPES[type];
    if (this.wave < config.minWave) {
      Logger.warn(`${type} unavailable until wave ${config.minWave}`);
      return false;
    }
    if (this.enemyQueue.length >= this.enemyQueueLimit) {
      Logger.warn('Enemy queue is full');
      return false;
    }
    const limit = this.getEnemyWaveLimit(type);
    const projectedCount = (this.enemyWaveCounts[type] || 0) + 1;
    if (projectedCount > limit) {
      Logger.warn(`Reached per-wave limit for ${type}`);
      return false;
    }
    if (this.waveEnemyQueued >= this.waveEnemyCap) {
      Logger.warn('Reached wave enemy cap');
      return false;
    }
    const cost = this.getEnemyPurchaseCost(type);
    if (this.enemyBudget < cost) {
      Logger.warn('Enemy player lacks sufficient budget');
      return false;
    }
    this.enemyBudget -= cost;
    this.enemyQueue.push({ type, addedAt: this.time });
    this.enemyWaveCounts[type] = projectedCount;
    this.maxEnemiesPerWave += 1;
    this.waveEnemyQueued += 1;
    this.waveActive = true;
    Logger.info(`Enemy player queued ${type}`);
    return true;
  }

  applyEnemyUpgrade(upgradeId) {
    const upgrade = ENEMY_UPGRADES[upgradeId];
    if (!upgrade) return false;
    const currentLevel = this.enemyUpgrades[upgradeId] || 0;
    const maxLevel = upgrade.maxLevel ?? (Array.isArray(upgrade.costs) ? upgrade.costs.length : 0);
    if (maxLevel && currentLevel >= maxLevel) {
      Logger.warn(`${upgrade.label} upgrade is maxed out`);
      return false;
    }
    const cost = upgrade.costs?.[currentLevel];
    if (!Number.isFinite(cost)) {
      Logger.warn('No further upgrade cost defined');
      return false;
    }
    if (this.enemyBudget < cost) {
      Logger.warn('Enemy player lacks sufficient budget');
      return false;
    }
    this.enemyBudget -= cost;
    const previousMultiplier = currentLevel === 0 ? 1 : upgrade.multipliers?.[currentLevel - 1] ?? 1;
    const nextMultiplier = upgrade.multipliers?.[currentLevel] ?? previousMultiplier;
    const multiplierStep = previousMultiplier > 0 ? nextMultiplier / previousMultiplier : nextMultiplier;
    switch (upgradeId) {
      case 'speed':
        this.enemyModifiers.speed *= multiplierStep;
        break;
      case 'health':
        this.enemyModifiers.health *= multiplierStep;
        break;
      default:
        break;
    }
    const previousInflation = currentLevel === 0 ? 1 : upgrade.inflation?.[currentLevel - 1] ?? 1;
    const nextInflation = upgrade.inflation?.[currentLevel] ?? previousInflation;
    const inflationStep = previousInflation > 0 ? nextInflation / previousInflation : nextInflation;
    if (inflationStep > 0) {
      this.enemyCostModifier *= inflationStep;
    }
    this.enemyUpgrades[upgradeId] = currentLevel + 1;
    Logger.info(`Enemy player upgraded ${upgrade.label} to level ${this.enemyUpgrades[upgradeId]}`);
    return true;
  }

  triggerEnemyAutoWave() {
    const payload = AUTO_WAVE_CONFIG.payload || [];
    if (!payload.length) return false;
    if (this.waveExpired) return false;
    if (this.time - this.enemyAutoWave.lastUsedAt < AUTO_WAVE_CONFIG.cooldownMs) {
      return false;
    }
    const queued = [];
    const provisionalCounts = {};
    let projectedQueue = this.enemyQueue.length;
    payload.forEach((type) => {
      const config = CONFIG.ENEMY_TYPES[type];
      if (!config) return;
      if (this.wave < config.minWave) return;
      if (this.waveEnemyQueued + queued.length >= this.waveEnemyCap) return;
      const limit = this.getEnemyWaveLimit(type);
      const current = (this.enemyWaveCounts[type] || 0) + (provisionalCounts[type] || 0);
      if (current >= limit) return;
      if (projectedQueue >= this.enemyQueueLimit) return;
      provisionalCounts[type] = (provisionalCounts[type] || 0) + 1;
      projectedQueue += 1;
      queued.push(type);
    });
    if (!queued.length) {
      Logger.warn('Auto wave payload unavailable');
      return false;
    }
    if (this.enemyBudget < AUTO_WAVE_CONFIG.cost) {
      Logger.warn('Enemy player lacks sufficient budget');
      return false;
    }
    this.enemyBudget -= AUTO_WAVE_CONFIG.cost;
    queued.forEach((type) => {
      this.enemyQueue.push({ type, addedAt: this.time, source: 'auto' });
      this.enemyWaveCounts[type] = (this.enemyWaveCounts[type] || 0) + 1;
    });
    this.maxEnemiesPerWave += queued.length;
    this.waveEnemyQueued += queued.length;
    this.waveActive = true;
    this.enemyAutoWave.lastUsedAt = this.time;
    Logger.info('Enemy player triggered auto wave');
    return true;
  }

  advanceWaveManually() {
    if (this.gameOver) return false;
    const hadOpposition = this.enemies.length > 0 || this.enemyQueue.length > 0 || this.waveActive;
    this.enemies = [];
    this.enemyQueue = [];
    this.spawnAccumulator = 0;
    this.enemiesSpawned = this.maxEnemiesPerWave;
    this.waveEnemyQueued = Math.max(this.waveEnemyQueued, this.maxEnemiesPerWave);
    this.waveExpired = true;
    this.waveActive = true;
    Logger.info('Wave manually advanced by players');
    return hadOpposition;
  }

  updateEnemyEconomy() {
    const incomeCap = ENEMY_INCOME_CONFIG.capWave;
    const incomeActive = (!incomeCap || this.wave < incomeCap) && this.enemyIncomeRate > 0;
    if (incomeActive) {
      this.enemyBudget += this.enemyIncomeRate * (this.deltaTime / 1000);
    }
    if (this.enemyBudget < 0) this.enemyBudget = 0;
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
