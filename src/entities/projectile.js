import { Logger } from '../core/logger.js';
import { getGame } from '../state/global-game.js';

const DEFAULT_SPEED = 5;
const SPLASH_RADIUS = 30;
const SIEGE_RADIUS = 50;
const LEVEL_COLORS = ['#ffffff', '#7df2ff', '#ffd166', '#ff6ad5', '#c3ff68'];

export const getLevelColor = (level) => {
  const normalized = Math.max(1, Math.floor(Number(level) || 1));
  const index = Math.min(LEVEL_COLORS.length - 1, normalized - 1);
  return LEVEL_COLORS[index];
};

export class Projectile {
  constructor(x, y, target, damage, type = 'standard', options = {}) {
    this.x = x;
    this.y = y;
    this.target = target;
    this.damage = damage;
    this.speed = DEFAULT_SPEED;
    this.type = type;
    this.level = Math.max(1, Math.floor(Number(options.level) || 1));
    this.color = options.color || null;
    Logger.debug(`Created projectile at (${x}, ${y})`);
  }

  update(game) {
    const context = game || getGame();
    if (!this.target) return true;

    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const dist = Math.hypot(dx, dy);
    const speedScale = context?.speedMultiplier || 1;
    const step = this.speed * speedScale;

    if (dist <= step) {
      this.hit(context);
      return true;
    }

    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    return false;
  }

  hit(game) {
    const context = game || getGame();
    if (this.type === 'splash' || this.type === 'siege') {
      const radius = this.type === 'siege' ? SIEGE_RADIUS : SPLASH_RADIUS;
      (context?.enemies || []).forEach((enemy) => {
        const dist = Math.hypot(enemy.x - this.target.x, enemy.y - this.target.y);
        if (dist <= radius) {
          enemy.takeDamage(this.damage);
        }
      });
      if (this.type === 'siege' && context?.flashEffects) {
        context.flashEffects.push({
          x: this.target.x,
          y: this.target.y,
          startTime: context.time ?? 0,
          duration: 500,
          radius,
          color: '211, 84, 0'
        });
      }
      Logger.debug('Projectile caused splash damage');
      return;
    }

    this.target.takeDamage(this.damage);
    Logger.debug(`Projectile hit enemy for ${this.damage} damage`);
  }

  draw(ctx) {
    const color = this.color || getLevelColor(this.level);
    const radius = 3 + Math.min(3, this.level - 1);
    if (this.type === 'sniper') {
      const target = this.target;
      const dx = target?.x - this.x;
      const dy = target?.y - this.y;
      const angle = Number.isFinite(dx) && Number.isFinite(dy) ? Math.atan2(dy, dx) : 0;
      const length = 14 + Math.min(6, this.level * 2);
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(-length * 0.4, 0);
      ctx.lineTo(length * 0.6, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (this.type === 'siege') {
      const outer = 8 + Math.min(6, this.level * 2);
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(this.x, this.y, outer, 0, Math.PI * 2);
      ctx.fillStyle = `${color}66`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.save();
    if (this.level > 1) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 4 + this.level * 2;
    }
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
}
