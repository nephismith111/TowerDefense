import { CONFIG } from '../config.js';
import { Logger } from '../core/logger.js';
import { Projectile, getLevelColor } from './projectile.js';
import { getGame } from '../state/global-game.js';
import { createStripedPattern, adjustColor } from '../utils/graphics.js';

const MONEY_INTERVAL = 5000;
const SPREADSHOT_TARGETS = 3;
const SPLASH_VIS_DURATION = 200;
const LASER_BEAM_COLOR = '#ffffff';
const SHIELD_COOLDOWN_MS = 5000;

export class Tower {
  constructor(x, y, type) {
    const config = CONFIG.TOWER_TYPES[type.toUpperCase()];
    if (!config) {
      Logger.error(`Invalid tower type: ${type}`);
      throw new Error(`Invalid tower type: ${type}`);
    }

    Object.assign(this, config);
    this.x = x;
    this.y = y;
    this.lastShot = -Infinity;
    this.lastGenerated = 0;
    this.target = null;
    this.currentTargets = null;
    this.pattern = null;
    this.stunnedUntil = 0;
    this.level = 1;
    this.shieldMaxHits = 1;
    this.shieldHitsRemaining = 1;
    this.shieldCooldownUntil = 0;
    Logger.debug(`Created ${this.name} at (${x}, ${y})`);
  }

  syncShieldState(currentTime) {
    if (this.special !== 'shield') return;
    const level = Math.max(1, Math.floor(Number(this.level) || 1));
    if (!Number.isFinite(this.shieldMaxHits) || this.shieldMaxHits !== level) {
      this.shieldMaxHits = level;
      if (!Number.isFinite(this.shieldHitsRemaining) || this.shieldHitsRemaining > level) {
        this.shieldHitsRemaining = level;
      }
    }
    if (this.shieldHitsRemaining <= 0 && currentTime >= this.shieldCooldownUntil) {
      this.shieldHitsRemaining = this.shieldMaxHits;
    }
  }

  isShieldActive(currentTime) {
    if (this.special !== 'shield') return false;
    this.syncShieldState(currentTime);
    return currentTime >= this.shieldCooldownUntil && this.shieldHitsRemaining > 0;
  }

  registerShieldHit(currentTime) {
    if (this.special !== 'shield') return false;
    this.syncShieldState(currentTime);
    if (currentTime < this.shieldCooldownUntil || this.shieldHitsRemaining <= 0) {
      return false;
    }
    this.shieldHitsRemaining -= 1;
    if (this.shieldHitsRemaining <= 0) {
      this.shieldCooldownUntil = currentTime + SHIELD_COOLDOWN_MS;
    }
    return true;
  }

  update(game, enemies, projectiles) {
    const context = game || getGame();
    if (!context) return;
    const currentTime = context.time;

    if (currentTime < this.stunnedUntil) {
      return;
    }

    if (this.special === 'shield') {
      this.syncShieldState(currentTime);
      return;
    }

    if (this.special === 'money') {
      if (!this.lastGenerated || currentTime - this.lastGenerated >= MONEY_INTERVAL) {
        const comboMultiplier = context.comboMultiplier ?? 1;
        const rewardMultiplier = Math.max(1, Math.floor(Number(this.level) || 1));
        const reward = Math.round(20 * comboMultiplier * Math.pow(2, rewardMultiplier - 1));
        const beforeMoney = context.money;
        context.addMoney ? context.addMoney(reward) : (context.money += reward);
        Logger.info(
          `Money Tower tick +$${reward} (before $${Math.floor(beforeMoney)}, after $${Math.floor(context.money)}, cap $${Math.floor(context.moneyCap ?? 0)})`
        );
        this.lastGenerated = currentTime;
        Logger.debug(`Money Tower generated $${reward}`);
      }
      return;
    }

    if (this.fireRate > 0 && currentTime - this.lastShot < this.fireRate) {
      return;
    }

    const targets = this.findTargets(enemies || []);
    if (targets.length === 0) return;

    this.attack(context, targets, projectiles || context.projectiles);
    this.lastShot = currentTime;
  }

  findTargets(enemies) {
    if (!enemies.length) return [];

    if (this.special === 'freeze') {
      const targetCount = Math.max(1, Math.floor(Number(this.level) || 1));
      return enemies
        .filter((enemy) => Math.hypot(enemy.x - this.x, enemy.y - this.y) <= this.range)
        .slice(0, targetCount);
    }

    if (this.special === 'spread') {
      return enemies
        .filter((enemy) => Math.hypot(enemy.x - this.x, enemy.y - this.y) <= this.range)
        .slice(0, SPREADSHOT_TARGETS);
    }

    if (this.special === 'tax') {
      return enemies.filter((enemy) => Math.hypot(enemy.x - this.x, enemy.y - this.y) <= this.range);
    }

    if (this.id === 'sniper') {
      const inRange = enemies.filter((enemy) => Math.hypot(enemy.x - this.x, enemy.y - this.y) <= this.range);
      if (inRange.length === 0) return [];
      const index = Math.floor(Math.random() * inRange.length);
      return [inRange[index]];
    }

    const inRange = enemies.filter((enemy) => Math.hypot(enemy.x - this.x, enemy.y - this.y) <= this.range);
    if (inRange.length === 0) return [];
    const index = Math.floor(Math.random() * inRange.length);
    return [inRange[index]];
  }

  attack(game, targets, projectiles) {
    if (!targets.length) return;

    switch (this.special) {
      case 'slow':
        targets.forEach((target) => {
          target.slowEffect = 0.65;
          target.slowDuration = 2000;
        });
        Logger.debug('Slow Tower applied slow effect');
        break;
      case 'freeze':
        targets.forEach((target) => {
          target.freezeDuration = 2000;
        });
        Logger.debug('Freeze Tower froze enemies');
        break;
      case 'poison':
      case 'tax':
        targets.forEach((target) => {
          target.taxDamage = this.damage || 2;
          target.taxDuration = 5000;
        });
        Logger.debug('Poison Tower applied poison effect');
        break;
      case 'splash':
        this.target = targets[0];
        {
          const projectile = new Projectile(this.x, this.y, targets[0], this.damage, 'splash', {
            level: this.level,
            color: getLevelColor(this.level)
          });
          projectile.speed *= game.projectileSpeedMultiplier || 1;
          projectiles.push(projectile);
        }
        Logger.debug('Splash Tower fired');
        break;
      case 'siege':
        this.target = targets[0];
        {
          const projectile = new Projectile(this.x, this.y, targets[0], this.damage, 'siege', {
            level: this.level,
            color: this.color
          });
          projectile.speed *= 0.9;
          projectile.speed *= game.projectileSpeedMultiplier || 1;
          projectiles.push(projectile);
        }
        Logger.debug('Siege Tower fired');
        break;
      case 'spread':
        this.currentTargets = targets;
        targets.forEach((target) => {
          const projectile = new Projectile(this.x, this.y, target, this.damage, 'standard', {
            level: this.level,
            color: getLevelColor(this.level)
          });
          projectile.speed *= game.projectileSpeedMultiplier || 1;
          projectiles.push(projectile);
        });
        Logger.debug('Spreadshot Tower fired at multiple targets');
        break;
      case 'laser':
        this.target = targets[0];
        targets.forEach((target) => {
          target.health -= this.damage;
        });
        Logger.debug('Laser Tower dealing continuous damage');
        break;
      default:
        {
          const isSniper = this.id === 'sniper';
          const projectile = new Projectile(this.x, this.y, targets[0], this.damage, isSniper ? 'sniper' : 'standard', {
            level: this.level,
            color: getLevelColor(this.level)
          });
          if (isSniper) {
            projectile.speed *= 2.5;
          }
          projectile.speed *= game.projectileSpeedMultiplier || 1;
          projectiles.push(projectile);
        }
        Logger.debug('Tower fired at enemy');
        break;
    }
  }

  draw(ctx, game) {
    const context = game || getGame();
    if (!ctx) return;

    if (!this.pattern) {
      const accent = adjustColor(this.color, 0.2);
      this.pattern = createStripedPattern(ctx, this.color, accent);
    }

    if (this.special === 'shield' && context?.time !== undefined) {
      const shieldActive = this.isShieldActive(context.time);
      if (shieldActive) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(127, 140, 141, 0.18)';
        ctx.strokeStyle = 'rgba(127, 140, 141, 0.55)';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (this.style?.shadow) {
      ctx.shadowColor = this.style.shadow.split('rgba')[1]?.slice(0, -1) ?? 'transparent';
      ctx.shadowBlur = parseInt(this.style.shadow.match(/\d+/)?.[0] ?? '0', 10);
    }

    ctx.beginPath();
    ctx.fillStyle = this.pattern || this.color;
    ctx.arc(this.x, this.y, 15, 0, Math.PI * 2);
    ctx.fill();

    if (this.style?.border) {
      const [borderWidth, , borderColor] = this.style.border.split(' ');
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = parseInt(borderWidth, 10) || 1;
      ctx.stroke();
    }

    ctx.save();
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeText(String(this.level || 1), this.x, this.y);
    ctx.fillStyle = '#fdfdfd';
    ctx.fillText(String(this.level || 1), this.x, this.y);
    ctx.restore();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;

    if (context?.selectedTower && context.selectedTower === this.id) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
      ctx.strokeStyle = `${this.color}88`;
      ctx.stroke();
    }

    const timeSinceLastShot = context ? context.time - this.lastShot : 0;
    if (context && context.time < this.stunnedUntil) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.arc(this.x, this.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (this.special === 'laser' && this.target && this.target.health > 0) {
      const beamColor = getLevelColor(this.level);
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.target.x, this.target.y);
      ctx.strokeStyle = beamColor || LASER_BEAM_COLOR;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowColor = beamColor || LASER_BEAM_COLOR;
      ctx.shadowBlur = 10 + Math.max(0, this.level - 1) * 4;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
    } else if (this.special === 'splash' && this.target && timeSinceLastShot <= SPLASH_VIS_DURATION) {
      ctx.beginPath();
      ctx.arc(this.target.x, this.target.y, 30, 0, Math.PI * 2);
      ctx.fillStyle = `${this.color}44`;
      ctx.fill();
      ctx.strokeStyle = this.color;
      ctx.stroke();
    } else if (this.special === 'spread' && this.currentTargets && timeSinceLastShot <= SPLASH_VIS_DURATION) {
      ctx.beginPath();
      this.currentTargets.forEach((target) => {
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(target.x, target.y);
      });
      ctx.strokeStyle = `${this.color}88`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
}
