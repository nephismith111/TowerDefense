import { CONFIG } from '../config.js';
import { COMBO_SETTINGS, SPECIAL_SETTINGS, MATH_DIFFICULTY_OPTIONS, TOWER_SCALING } from '../balance.js';
import { Logger } from '../core/logger.js';
import { Tower } from '../entities/tower.js';
import { Enemy } from '../entities/enemy.js';
import { getGame, setGame } from './global-game.js';
import { TEXTURES } from '../textures.js';
import { createStripedPattern } from '../utils/graphics.js';
import { buildWaveQueue } from '../domain/wave-planner.js';
import { getMoneyCap, getWaveBounty } from '../domain/economy.js';
import { getEconomyCost, getEconomyMultiplier, getUpgradeCost, getUpgradeMultiplier } from '../domain/upgrade-planner.js';
import { getComboMultiplier, getSupportReward } from '../domain/combo.js';
import { getFreezePulseCost, getScreenBurstCost, getScreenBurstDamage } from '../domain/specials.js';
import { attachSupportControls } from '../input/support-controller.js';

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

    this.towerCostModifier = 1;
    this.waveQueue = [];
    this.waveTotalCount = 0;
    this.waveActive = false;
    this.backgroundPattern = null;
    this.pathPattern = null;
    this.money = CONFIG.INITIAL_MONEY;
    this.flashEffects = [];
    this.destroyerProjectiles = [];
    this.powerups = {
      rate: { count: 0, multiplier: 1 },
      range: { count: 0, multiplier: 1 },
      power: { count: 0, multiplier: 1 },
      velocity: { count: 0, multiplier: 1 },
      economy: { count: 0, multiplier: 1 }
    };
    this.speedMultiplier = 1;
    this.projectileSpeedMultiplier = 1;
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.mathPrompt = null;
    this.mathAnswer = null;
    this.mathDeadline = 0;
    this.mathIntervalMs = COMBO_SETTINGS.promptIntervalMs;
    this.lastSupportReward = 0;
    this.mathInput = null;
    this.mathPromptEl = null;
    this.mathTimerEl = null;
    this.mathInputValue = '';
    this.mathDifficulty = MATH_DIFFICULTY_OPTIONS[0]?.id || 'single';
    this.mathDifficultySelect = null;
    this.specials = {
      screenBurst: { count: 0 },
      freezePulse: { count: 0, armed: false }
    };
    this.freezePulseArea = null;
    this.towerCounts = {};
    this.towerPlacedCounts = {};
    this.towerPlacementOrder = {};
    this.lives = CONFIG.INITIAL_LIVES;
    this.wave = 1;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.bomberBombs = [];
    this.selectedTower = null;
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
    this.manualAdvanceReady = true;
    this.moneyCap = getMoneyCap(this.powerups.economy.count);
    this.money = Math.min(this.money, this.moneyCap);

    this.initializeTowerCounts();
    this.initializeTowerSelection();
    this.initializePowerups();
    this.initializeSpecials();
    this.initializeWaveControls();
    this.initializeMathLane();
    this.initializeEventHandlers();
    attachSupportControls(this.document);

    Logger.info('Game state initialized');
    this.startWave();
  }

  initializeTowerCounts() {
    Object.keys(CONFIG.TOWER_TYPES).forEach((type) => {
      this.towerCounts[type.toLowerCase()] = 0;
      this.towerPlacedCounts[type.toLowerCase()] = 0;
      this.towerPlacementOrder[type.toLowerCase()] = [];
    });
  }

  removeTowerFromOrder(tower) {
    if (!tower?.id) return;
    const typeKey = tower.id.toLowerCase();
    const order = this.towerPlacementOrder[typeKey];
    if (!order) return;
    const index = order.indexOf(tower);
    if (index >= 0) {
      order.splice(index, 1);
    }
  }

  removeOldestTower(typeKey) {
    const key = typeKey?.toLowerCase();
    if (!key) return null;
    const order = this.towerPlacementOrder[key];
    if (!order || order.length === 0) return null;
    const oldest = order.shift();
    if (!oldest) return null;
    const index = this.towers.indexOf(oldest);
    if (index >= 0) {
      this.towers.splice(index, 1);
    }
    if (this.towerCounts[key] > 0) {
      this.towerCounts[key] -= 1;
    }
    return oldest;
  }

  initializePowerups() {
    ['Rate', 'Range', 'Power', 'Velocity', 'Economy'].forEach((type) => {
      const btn = this.document?.getElementById(`boost${type}`);
      if (!btn) return;
      btn.onclick = () => this.purchasePowerup(type.toLowerCase());
    });
  }

  initializeMathLane() {
    if (!this.document) return;
    this.mathPromptEl = this.document.getElementById('mathPrompt');
    this.mathTimerEl = this.document.getElementById('mathTimer');
    this.mathInput = this.document.getElementById('mathAnswer');
    this.mathDifficultySelect = this.document.getElementById('mathDifficulty');
    if (this.mathDifficultySelect) {
      this.mathDifficultySelect.value = this.mathDifficulty;
      this.mathDifficultySelect.addEventListener('change', (event) => {
        this.mathDifficulty = event.target.value;
        this.resetCombo();
        this.generateMathPrompt();
      });
    }
    this.generateMathPrompt();
  }

  initializeSpecials() {
    if (!this.document) return;
    const screenBurstButton = this.document.getElementById('screenBurst');
    if (screenBurstButton) {
      screenBurstButton.addEventListener('click', () => this.triggerScreenBurst());
    }
    const freezePulseButton = this.document.getElementById('freezePulse');
    if (freezePulseButton) {
      freezePulseButton.addEventListener('click', () => this.armFreezePulse());
    }
  }

  initializeWaveControls() {
    if (!this.document) return;
    const waveCount = this.document.getElementById('enemyQueueLimit');
    if (waveCount) waveCount.textContent = String(this.waveTotalCount);
    const queuedCount = this.document.getElementById('enemyQueueLength');
    if (queuedCount) queuedCount.textContent = String(this.waveQueue.length);
  }

  generateMathPrompt() {
    const option = MATH_DIFFICULTY_OPTIONS.find((entry) => entry.id === this.mathDifficulty)
      || MATH_DIFFICULTY_OPTIONS[0];
    const [min, max] = option.range;
    const left = Math.floor(this.random() * (max - min + 1)) + min;
    const right = Math.floor(this.random() * (max - min + 1)) + min;
    const op = option.ops[Math.floor(this.random() * option.ops.length)];
    if (op === '+') {
      this.mathPrompt = `${left} + ${right}`;
      this.mathAnswer = left + right;
    } else if (op === '-') {
      const high = Math.max(left, right);
      const low = Math.min(left, right);
      this.mathPrompt = `${high} - ${low}`;
      this.mathAnswer = high - low;
    } else {
      this.mathPrompt = `${left} × ${right}`;
      this.mathAnswer = left * right;
    }
    this.mathDeadline = this.time + this.mathIntervalMs;
    if (this.mathPromptEl) {
      this.mathPromptEl.textContent = this.mathPrompt;
    }
    this.mathInputValue = '';
    this.syncMathInput();
  }

  resetCombo() {
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.lastSupportReward = 0;
  }

  addMoney(amount) {
    if (!Number.isFinite(amount)) return;
    const next = this.money + amount;
    if (amount <= 0) {
      this.money = next;
      return;
    }
    const cap = Number.isFinite(this.moneyCap) ? this.moneyCap : next;
    this.money = Math.min(next, cap);
  }

  applySupportReward() {
    const baseReward = getSupportReward(this.wave, this.mathDifficulty);
    const reward = Math.round(baseReward * this.comboMultiplier);
    this.lastSupportReward = reward;
    this.addMoney(reward);
    this.spawnSupportPopup(reward);
  }

  spawnSupportPopup(amount) {
    if (!this.document) return;
    const lane = this.document.querySelector('.math-lane');
    if (!lane) return;
    const popup = this.document.createElement('div');
    popup.className = 'math-reward';
    popup.textContent = `+$${amount}`;
    lane.appendChild(popup);
    setTimeout(() => popup.remove(), 900);
  }

  submitMathAnswer(rawValue) {
    if (rawValue === null || rawValue === undefined) return;
    const trimmed = String(rawValue).trim();
    if (trimmed.length === 0) return;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed !== this.mathAnswer) {
      this.resetCombo();
      this.generateMathPrompt();
      return;
    }
    this.comboCount += 1;
    this.comboMultiplier = getComboMultiplier(this.comboCount);
    this.applySupportReward();
    this.generateMathPrompt();
  }

  handleMathKey(event) {
    if (!this.mathPrompt) return;
    const isInput = event.target && ['input', 'textarea'].includes(event.target.tagName?.toLowerCase());
    if (isInput && event.target !== this.mathInput) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === 'Backspace') {
      this.mathInputValue = this.mathInputValue.slice(0, -1);
      this.syncMathInput();
      event.preventDefault();
      return;
    }

    if (!/^\d$/.test(event.key)) return;
    this.mathInputValue += event.key;
    if (this.mathAnswer !== null && this.mathInputValue === String(this.mathAnswer)) {
      this.comboCount += 1;
      this.comboMultiplier = getComboMultiplier(this.comboCount);
      this.applySupportReward();
      this.mathInputValue = '';
      this.generateMathPrompt();
    } else if (this.mathInputValue.length > String(this.mathAnswer).length) {
      this.mathInputValue = this.mathInputValue.slice(-String(this.mathAnswer).length);
    }
    this.syncMathInput();
    event.preventDefault();
  }

  syncMathInput() {
    if (this.mathInput) {
      this.mathInput.value = this.mathInputValue;
    }
  }

  triggerScreenBurst() {
    const special = this.specials.screenBurst;
    const cost = getScreenBurstCost(special.count);
    if (this.money < cost) return false;
    this.money -= cost;
    special.count += 1;
    const damage = getScreenBurstDamage(special.count);
    this.enemies.forEach((enemy) => enemy.takeDamage(damage));
    this.flashEffects.push({
      x: this.canvas.width / 2,
      y: this.canvas.height / 2,
      startTime: this.time,
      duration: 400,
      radius: 220,
      color: '255, 120, 120'
    });
    Logger.info(`Screen burst fired for ${damage} damage`);
    return true;
  }

  armFreezePulse() {
    const special = this.specials.freezePulse;
    if (special.armed) return false;
    const cost = getFreezePulseCost(special.count);
    if (this.money < cost) return false;
    this.money -= cost;
    special.count += 1;
    special.armed = true;
    Logger.info('Freeze pulse armed');
    return true;
  }

  activateFreezePulse(x, y) {
    const special = this.specials.freezePulse;
    if (!special.armed) return false;
    special.armed = false;
    this.freezePulseArea = {
      x,
      y,
      radius: SPECIAL_SETTINGS.freezePulse.radius,
      expiresAt: this.time + SPECIAL_SETTINGS.freezePulse.durationMs
    };
    Logger.info('Freeze pulse activated');
    return true;
  }

  applyFreezePulse(enemy) {
    if (!this.freezePulseArea) return;
    if (this.time >= this.freezePulseArea.expiresAt) {
      this.freezePulseArea = null;
      return;
    }
    const dist = Math.hypot(enemy.x - this.freezePulseArea.x, enemy.y - this.freezePulseArea.y);
    if (dist <= this.freezePulseArea.radius) {
      enemy.freezeDuration = Math.max(enemy.freezeDuration, 250);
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

        if (minWave > 1) {
          const lockDiv = this.document.createElement('div');
          lockDiv.className = 'tower-lock';
          lockDiv.dataset.role = 'tower-lock';
          lockDiv.textContent = `Wave ${minWave}`;
          lockDiv.hidden = this.wave >= minWave;
          button.appendChild(lockDiv);
        }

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
        const nextSpeed = Number.parseFloat(e.target.value);
        if (!Number.isFinite(nextSpeed) || nextSpeed <= 0) return;
        this.speedMultiplier = nextSpeed;
        Logger.info(`Game speed set to ${this.speedMultiplier}x`);
      });
    }

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;
    });

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (this.specials.freezePulse.armed) {
        this.activateFreezePulse(x, y);
        return;
      }

      if (!this.selectedTower) return;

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
      this.towerPlacedCounts[towerKey] = this.towerPlacedCounts[towerKey] || 0;
      if (towerConfig.maxCount && this.towerCounts[towerKey] >= towerConfig.maxCount) {
        const removed = this.removeOldestTower(towerKey);
        if (removed) {
          this.displayPoof(removed.x, removed.y);
          Logger.info(`Oldest ${this.selectedTower} tower removed to make room`);
        }
      }

      try {
        const tower = new Tower(gridX, gridY, this.selectedTower);
        tower.level = this.getNextTowerLevel(towerKey);
        this.applyTowerStats(tower);
        this.towers.push(tower);
        this.money -= purchaseCost;
        this.towerCounts[towerKey] += 1;
        this.towerPlacedCounts[towerKey] += 1;
        this.towerPlacementOrder[towerKey]?.push(tower);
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

    if (this.document) {
      this.document.addEventListener('keydown', (event) => {
        if (event.key === '?') {
          this.money = this.moneyCap;
          this.updateUI();
          Logger.info('Cheat activated: money filled to cap');
          event.preventDefault();
          return;
        }
        this.handleMathKey(event);
      });
    }
  }

  purchasePowerup(type) {
    const powerup = this.powerups[type];
    if (!powerup || powerup.count >= 10000) return;
    const currentCost = type === 'economy'
      ? getEconomyCost(powerup.count)
      : getUpgradeCost(powerup.count);
    if (this.money < currentCost) return;

    this.money -= currentCost;
    powerup.count += 1;
    powerup.multiplier = type === 'economy'
      ? getEconomyMultiplier(powerup.count)
      : getUpgradeMultiplier(powerup.count);
    if (type === 'economy') {
      this.moneyCap = getMoneyCap(powerup.count);
      this.money = Math.min(this.money, this.moneyCap);
    }

    switch (type) {
      case 'rate':
      case 'range':
      case 'power':
        this.towers.forEach((tower) => this.applyTowerStats(tower));
        break;
      case 'velocity':
        this.projectileSpeedMultiplier = this.powerups.velocity.multiplier;
        break;
      case 'economy':
        break;
      default:
        break;
    }

    const buttonId = `boost${type.charAt(0).toUpperCase() + type.slice(1)}`;
    const countElement = this.document?.querySelector(`#${buttonId} .powerup-count`);
    if (countElement) {
      countElement.textContent = `${powerup.count}`;
    }
    const costElement = this.document?.querySelector(`#${buttonId} .powerup-cost`);
    if (costElement) {
      const nextCost = type === 'economy'
        ? getEconomyCost(powerup.count)
        : getUpgradeCost(powerup.count);
      costElement.textContent = `$${nextCost}`;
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

    while (this.spawnAccumulator >= this.spawnInterval) {
      const spawned = this.spawnEnemy();
      if (!spawned) {
        break;
      }
      this.spawnAccumulator -= this.spawnInterval;
    }

    if (this.mathDeadline && this.time >= this.mathDeadline) {
      this.resetCombo();
      this.generateMathPrompt();
    }

    this.enemies = this.enemies.filter((enemy) => {
      this.applyFreezePulse(enemy);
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

        const fireRate = CONFIG.ENEMY_TYPES.DESTROYER.fireRate ?? 5000;
        const projectileSpeed = CONFIG.ENEMY_TYPES.DESTROYER.projectileSpeed * (1 + Math.log(this.wave) / 3);

        if (this.time - enemy.lastShot >= fireRate) {
          let targetTower = null;
          if (this.towers.length > 0) {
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
      if (enemy.special === 'bombard') {
        this.tryDropBomberBomb(enemy);
      }
      if (enemy.health <= 0) {
        this.addMoney(enemy.value);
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
              this.removeTowerFromOrder(tower);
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
    this.bomberBombs = this.bomberBombs.filter((bomb) => this.updateBomberBomb(bomb));

    if (this.lives <= 0) {
      this.gameOver = true;
      Logger.info('Game Over!');
      const win = this.document?.defaultView;
      win?.alert?.('Game Over!');
    }

    if (this.waveActive && this.enemies.length === 0 && this.waveQueue.length === 0) {
      this.completeWave(false);
    }

    this.updateUI();
  }

  startWave() {
    if (this.gameOver) return;
    if (COMBO_SETTINGS.resetOnWave) {
      this.resetCombo();
    }
    this.waveQueue = buildWaveQueue(this.wave, this.random);
    this.waveTotalCount = this.waveQueue.length;
    this.waveActive = true;
    this.spawnAccumulator = 0;
    Logger.info(`Wave ${this.wave} queued (${this.waveTotalCount})`);
    this.updateUI();
  }

  completeWave(manual = false) {
    const bounty = getWaveBounty(this.wave);
    this.addMoney(bounty);
    Logger.info(`Wave ${this.wave} completed — bounty +$${bounty}`);
    this.manualAdvanceReady = !manual;
    this.wave += 1;
    this.startWave();
  }

  updateDestroyerProjectile(projectile) {
    const dx = projectile.targetX - projectile.x;
    const dy = projectile.targetY - projectile.y;
    const dist = Math.hypot(dx, dy);
    const step = projectile.speed * (this.deltaTime / FRAME_MS);

    const hitDistance = Math.min(step, dist || step);
    const nextX = dist === 0 ? projectile.x : projectile.x + (dx / dist) * hitDistance;
    const nextY = dist === 0 ? projectile.y : projectile.y + (dy / dist) * hitDistance;

    const shieldHit = this.towers.find((tower) => {
      if (tower.special !== 'shield' || typeof tower.isShieldActive !== 'function') {
        return false;
      }
      if (!tower.isShieldActive(this.time)) return false;
      const radius = tower.range || 0;
      return Math.hypot(nextX - tower.x, nextY - tower.y) <= radius;
    });

    if (shieldHit && typeof shieldHit.registerShieldHit === 'function') {
      shieldHit.registerShieldHit(this.time);
      this.displayCustomPoof(nextX, nextY, 'SHIELD');
      Logger.info('Shield tower absorbed a destroyer shot');
      return false;
    }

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
          this.removeTowerFromOrder(tower);
          return false;
        }
        return true;
      });
      return false;
    }

    projectile.x = nextX;
    projectile.y = nextY;
    return true;
  }

  tryDropBomberBomb(enemy) {
    const towers = this.towers;
    if (!towers.length) return;

    const bombRange = enemy.bombRange ?? 120;
    const bombCooldown = enemy.bombCooldown ?? 2500;

    if (this.time - enemy.lastBombTime < bombCooldown) {
      return;
    }

    let nearest = towers[0];
    let nearestDist = Math.hypot(nearest.x - enemy.x, nearest.y - enemy.y);
    for (let i = 1; i < towers.length; i += 1) {
      const tower = towers[i];
      const dist = Math.hypot(tower.x - enemy.x, tower.y - enemy.y);
      if (dist < nearestDist) {
        nearest = tower;
        nearestDist = dist;
      }
    }

    if (nearestDist > bombRange) {
      return;
    }

    const bombSpeed = enemy.bombSpeed ?? 3;
      this.bomberBombs.push({
      x: enemy.x,
      y: enemy.y,
      targetX: nearest.x,
      targetY: nearest.y,
      speed: bombSpeed,
      radius: enemy.bombRadius ?? 60,
      color: '255, 210, 90'
    });
    enemy.lastBombTime = this.time;
  }

  updateBomberBomb(bomb) {
    const dx = bomb.targetX - bomb.x;
    const dy = bomb.targetY - bomb.y;
    const dist = Math.hypot(dx, dy);
    const step = bomb.speed * (this.deltaTime / FRAME_MS);

    if (dist <= step || dist === 0) {
      const impactX = dist === 0 ? bomb.x : bomb.targetX;
      const impactY = dist === 0 ? bomb.y : bomb.targetY;
      this.flashEffects.push({
        x: impactX,
        y: impactY,
        startTime: this.time,
        duration: 650,
        radius: bomb.radius,
        color: bomb.color,
        wave: true
      });

      this.towers = this.towers.filter((tower) => {
        const towerDist = Math.hypot(tower.x - impactX, tower.y - impactY);
        if (towerDist <= bomb.radius) {
          const towerType = tower.id.toLowerCase();
          if (this.towerCounts[towerType] > 0) {
            this.towerCounts[towerType] -= 1;
          }
          this.removeTowerFromOrder(tower);
          this.displayPoof(tower.x, tower.y);
          return false;
        }
        return true;
      });

      this.displayPoof(impactX, impactY);
      return false;
    }

    const stepDist = Math.min(step, dist);
    bomb.x += (dx / dist) * stepDist;
    bomb.y += (dy / dist) * stepDist;
    return true;
  }

  spawnEnemy() {
    if (this.waveQueue.length > 0) {
      const nextType = this.waveQueue.shift();
      this.enemies.push(new Enemy(nextType, this.path, this));
      Logger.debug(`Queued ${nextType} enemy deployed`);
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

    if (this.freezePulseArea) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.freezePulseArea.x, this.freezePulseArea.y, this.freezePulseArea.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.15)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.lineWidth = 1;
    }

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

    this.bomberBombs.forEach((bomb) => {
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f1c40f';
      ctx.fill();
      ctx.shadowColor = '#f39c12';
      ctx.shadowBlur = 8;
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
      if (flash.wave) {
        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.arc(flash.x, flash.y, radius, 0, Math.PI * 2);
        this.ctx.strokeStyle = `rgba(${flash.color || '255, 210, 90'}, ${alpha * 0.9})`;
        this.ctx.lineWidth = 3;
        this.ctx.stroke();
        this.ctx.restore();
      }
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
    const moneyFill = this.document?.getElementById('moneyFill');
    if (moneyFill) {
      const cap = this.moneyCap || 1;
      const clamped = Math.max(0, Math.min(cap, this.money));
      moneyFill.style.width = `${(clamped / cap) * 100}%`;
    }
    const livesEl = this.document?.getElementById('lives');
    if (livesEl) livesEl.textContent = this.lives;
    const lifeFill = this.document?.getElementById('lifeFill');
    if (lifeFill) {
      const maxLives = CONFIG.INITIAL_LIVES || 1;
      const clamped = Math.max(0, Math.min(maxLives, this.lives));
      lifeFill.style.width = `${(clamped / maxLives) * 100}%`;
    }
    const waveEl = this.document?.getElementById('wave');
    if (waveEl) waveEl.textContent = this.wave;
    const waveBountyEl = this.document?.getElementById('waveBounty');
    if (waveBountyEl) waveBountyEl.textContent = `$${getWaveBounty(this.wave)}`;
    const comboEl = this.document?.getElementById('comboMultiplier');
    if (comboEl) comboEl.textContent = `x${this.comboMultiplier.toFixed(2)}`;
    const comboFill = this.document?.getElementById('comboFill');
    if (comboFill) {
      const capped = Math.min(100, this.comboCount);
      comboFill.style.width = `${capped}%`;
    }
    const comboCountEl = this.document?.getElementById('comboCount');
    if (comboCountEl) comboCountEl.textContent = this.comboCount;
    const supportBonusEl = this.document?.getElementById('supportBonus');
    if (supportBonusEl) supportBonusEl.textContent = `$${this.lastSupportReward}`;
    if (this.mathTimerEl && this.mathDeadline) {
      const remaining = Math.max(0, Math.ceil((this.mathDeadline - this.time) / 1000));
      this.mathTimerEl.textContent = `${remaining}s`;
    }
    const waveTotalEl = this.document?.getElementById('enemyQueueLimit');
    if (waveTotalEl) waveTotalEl.textContent = this.waveTotalCount;
    const waveQueuedEl = this.document?.getElementById('enemyQueueLength');
    if (waveQueuedEl) waveQueuedEl.textContent = this.waveQueue.length;
    const waveSpawnedEl = this.document?.getElementById('enemyQueueCount');
    if (waveSpawnedEl) waveSpawnedEl.textContent = Math.max(0, this.waveTotalCount - this.waveQueue.length);
    const advanceWaveButton = this.document?.getElementById('advanceWaveButton');
    if (advanceWaveButton) {
      advanceWaveButton.disabled = !this.manualAdvanceReady;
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

    Object.keys(this.powerups).forEach((type) => {
      const buttonId = `boost${type.charAt(0).toUpperCase() + type.slice(1)}`;
      const button = this.document?.getElementById(buttonId);
      if (!button) return;
      const powerup = this.powerups[type];
      const costElement = button.querySelector('.powerup-cost');
      const countElement = button.querySelector('.powerup-count');
      const cost = type === 'economy'
        ? getEconomyCost(powerup.count)
        : getUpgradeCost(powerup.count);
      if (costElement) costElement.textContent = `$${cost}`;
      if (countElement) countElement.textContent = `${powerup.count}`;
      button.disabled = this.money < cost;
    });

    const screenBurstButton = this.document?.getElementById('screenBurst');
    if (screenBurstButton) {
      const cost = getScreenBurstCost(this.specials.screenBurst.count);
      const costEl = screenBurstButton.querySelector('.powerup-cost');
      const countEl = screenBurstButton.querySelector('.powerup-count');
      if (costEl) costEl.textContent = `$${cost}`;
      if (countEl) countEl.textContent = `${this.specials.screenBurst.count}`;
      screenBurstButton.disabled = this.money < cost;
    }

    const freezePulseButton = this.document?.getElementById('freezePulse');
    if (freezePulseButton) {
      const cost = getFreezePulseCost(this.specials.freezePulse.count);
      const costEl = freezePulseButton.querySelector('.powerup-cost');
      const countEl = freezePulseButton.querySelector('.powerup-count');
      if (costEl) costEl.textContent = `$${cost}`;
      if (countEl) countEl.textContent = this.specials.freezePulse.armed ? 'Armed' : `${this.specials.freezePulse.count}`;
      freezePulseButton.disabled = this.specials.freezePulse.armed || this.money < cost;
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

  getTowerCost(towerId) {
    const config = CONFIG.TOWER_TYPES[towerId.toUpperCase()];
    if (!config) return Infinity;
    const towerKey = config.id?.toLowerCase() || towerId.toLowerCase();
    const count = this.towerPlacedCounts[towerKey] || 0;
    const multiplier = Math.pow(1 + TOWER_SCALING.costGrowth, count);
    return Math.ceil(config.cost * multiplier);
  }

  getNextTowerLevel(towerKey) {
    const count = this.towerPlacedCounts[towerKey] || 0;
    const placementNumber = count + 1;
    return 1 + Math.floor((placementNumber - 1) / TOWER_SCALING.towersPerLevel);
  }

  getTowerPowerMultiplier(level) {
    return Math.pow(1 + TOWER_SCALING.powerGrowth, level - 1);
  }

  applyTowerStats(tower) {
    const config = CONFIG.TOWER_TYPES[tower.id.toUpperCase()];
    if (!config) return;
    const level = Math.max(1, Math.floor(Number(tower.level) || 1));
    const powerMultiplier = this.getTowerPowerMultiplier(level);
    tower.fireRate = config.fireRate / this.powerups.rate.multiplier;
    tower.range = config.range * this.powerups.range.multiplier;
    tower.damage = config.damage * this.powerups.power.multiplier * powerMultiplier;
  }

  advanceWaveManually() {
    if (this.gameOver) return false;
    const hadOpposition = this.enemies.length > 0 || this.waveQueue.length > 0 || this.waveActive;
    if (!this.manualAdvanceReady) {
      return false;
    }
    if (this.waveQueue.length === 0 && this.enemies.length === 0) {
      return false;
    }
    this.enemies = [];
    this.waveQueue = [];
    this.projectiles = [];
    this.destroyerProjectiles = [];
    this.completeWave(true);
    this.updateUI();
    Logger.info('Wave manually advanced by players');
    return hadOpposition;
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
