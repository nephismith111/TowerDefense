import { CONFIG } from '../config.js';
import { Logger } from '../core/logger.js';
import { getGame } from '../state/global-game.js';
import { createStripedPattern, adjustColor } from '../utils/graphics.js';
import { getEnemyScaling } from '../domain/wave-planner.js';

const HEAL_RADIUS = 50;

export class Enemy {
  constructor(type, path, game) {
    const config = CONFIG.ENEMY_TYPES[type.toUpperCase()];
    if (!config) {
      Logger.error(`Invalid enemy type: ${type}`);
      throw new Error(`Invalid enemy type: ${type}`);
    }

    const context = game || getGame();
    const wave = context?.wave ?? 1;
    const scaling = getEnemyScaling(wave);

    Object.assign(this, config);
    this.path = path;
    this.pathIndex = 0;
    this.x = path[0].x;
    this.y = path[0].y;
    this.health = this.maxHealth = config.health * scaling.healthMultiplier;
    this.speed = config.speed * scaling.speedMultiplier;
    this.value = config.value * scaling.healthMultiplier;
    this.currentSpeed = this.speed;
    this.slowEffect = 1;
    this.slowDuration = 0;
    this.freezeDuration = 0;
    this.taxDuration = 0;
    this.lastTaxTick = 0;

    if (this.special === 'shield') {
      this.shield = config.shield;
    }

    this.pattern = null;
    this.lastStunTick = -Infinity;
    this.lastBombTime = -Infinity;
    this.heading = 0;

    Logger.debug(`Spawned ${this.description} enemy`);
  }

  update(game) {
    const context = game || getGame();
    if (!context) return false;

    if (this.slowDuration > 0) {
      this.slowDuration -= context.deltaTime;
      this.currentSpeed = this.speed * this.slowEffect * context.speedMultiplier;
    } else {
      this.currentSpeed = this.speed * context.speedMultiplier;
      this.slowEffect = 1;
    }

    if (this.freezeDuration > 0) {
      this.freezeDuration -= context.deltaTime;
      return false;
    }

    if (this.taxDuration > 0) {
      this.taxDuration -= context.deltaTime;
      if (!this.lastTaxTick) {
        this.lastTaxTick = context.time;
      }
      if (context.time - this.lastTaxTick >= 1000) {
        this.health -= this.taxDamage;
        this.lastTaxTick = context.time;
      }
    }

    if (this.special === 'regenerate') {
      this.health = Math.min(
        this.health + 0.1 * this.maxHealth * (context.deltaTime / 1000) * context.speedMultiplier,
        this.maxHealth
      );
    }

    if (this.special === 'heal') {
      (context.enemies || []).forEach((enemy) => {
        if (enemy === this) return;
        const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
        if (dist < HEAL_RADIUS) {
          enemy.health = Math.min(
            enemy.health + 0.05 * enemy.maxHealth * (context.deltaTime / 1000) * context.speedMultiplier,
            enemy.maxHealth
          );
        }
      });
    }

    if (this.special === 'stun') {
      if (context.time - this.lastStunTick >= 1000) {
        (context.towers || []).forEach((tower) => {
          const dist = Math.hypot(tower.x - this.x, tower.y - this.y);
          if (dist <= HEAL_RADIUS) {
            tower.stunnedUntil = Math.max(tower.stunnedUntil, context.time + 1500);
          }
        });
        this.lastStunTick = context.time;
      }
    }

    if (this.movement === 'seek_tower') {
      const towers = context.towers || [];
      if (towers.length > 0) {
        let nearest = towers[0];
        let nearestDist = Math.hypot(nearest.x - this.x, nearest.y - this.y);
        for (let i = 1; i < towers.length; i += 1) {
          const tower = towers[i];
          const dist = Math.hypot(tower.x - this.x, tower.y - this.y);
          if (dist < nearestDist) {
            nearest = tower;
            nearestDist = dist;
          }
        }
        if (nearestDist > 0) {
          const dx = nearest.x - this.x;
          const dy = nearest.y - this.y;
          this.heading = Math.atan2(dy, dx);
          const step = Math.min(nearestDist, this.currentSpeed);
          this.x += (dx / nearestDist) * step;
          this.y += (dy / nearestDist) * step;
        }
        return false;
      }
    }

    if (this.pathIndex >= this.path.length - 1) {
      return true;
    }

    const target = this.path[this.pathIndex + 1];
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < this.currentSpeed) {
      this.pathIndex += 1;
      Logger.debug(`Enemy reached waypoint ${this.pathIndex}`);
    } else if (dist > 0) {
      this.x += (dx / dist) * this.currentSpeed;
      this.y += (dy / dist) * this.currentSpeed;
    }

    return false;
  }

  draw(ctx, game) {
    const context = game || getGame();
    if (!ctx) return;
    if (this.special === 'invisible' && !context?.canSeeInvisible) {
      return;
    }

    if (!this.pattern) {
      this.pattern = createStripedPattern(ctx, this.color, adjustColor(this.color, -0.2));
    }

    if (this.style?.shadow) {
      ctx.shadowColor = this.style.shadow.split('rgba')[1].slice(0, -1);
      ctx.shadowBlur = parseInt(this.style.shadow.match(/\d+/)[0], 10);
    }

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.pattern || this.color;
    ctx.fill();

    if (this.style?.border) {
      ctx.strokeStyle = this.style.border.split(' ')[2];
      ctx.lineWidth = parseInt(this.style.border.split(' ')[0], 10);
      ctx.stroke();
    }

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;

    const healthPercent = this.health / this.maxHealth;
    ctx.fillStyle = `rgb(${255 * (1 - healthPercent)}, ${255 * healthPercent}, 0)`;
    ctx.fillRect(this.x - 15, this.y - 20, 30 * healthPercent, 5);

    if (this.shield > 0) {
      ctx.strokeStyle = '#3498db';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    if (this.special === 'heal') {
      ctx.save();
      const radius = HEAL_RADIUS;
      ctx.beginPath();
      ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
      const gradient = ctx.createRadialGradient(this.x, this.y, radius * 0.2, this.x, this.y, radius);
      gradient.addColorStop(0, 'rgba(0, 255, 120, 0.25)');
      gradient.addColorStop(1, 'rgba(0, 255, 120, 0)');
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.restore();
    }

    if (this.special === 'bombard') {
      const angle = Number.isFinite(this.heading) ? this.heading : 0;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(angle);
      ctx.strokeStyle = 'rgba(236, 240, 241, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-this.size - 4, 0);
      ctx.lineTo(-this.size - 16, -7);
      ctx.moveTo(this.size + 4, 0);
      ctx.lineTo(this.size + 16, -7);
      ctx.stroke();
      ctx.restore();
    }
  }

  takeDamage(damage) {
    let remaining = damage;
    if (this.shield > 0) {
      const shieldDamage = Math.min(this.shield, remaining);
      this.shield -= shieldDamage;
      remaining -= shieldDamage;
    }
    this.health -= remaining;
  }
}
