import { Logger } from '../core/logger.js';
import { getGame } from '../state/global-game.js';

const DEFAULT_SPEED = 5;
const SPLASH_RADIUS = 30;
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
    if (this.type === 'splash') {
      (context?.enemies || []).forEach((enemy) => {
        const dist = Math.hypot(enemy.x - this.target.x, enemy.y - this.target.y);
        if (dist <= SPLASH_RADIUS) {
          enemy.takeDamage(this.damage);
        }
      });
      Logger.debug('Projectile caused splash damage');
      return;
    }

    this.target.takeDamage(this.damage);
    Logger.debug(`Projectile hit enemy for ${this.damage} damage`);
  }

  draw(ctx) {
    const color = this.color || getLevelColor(this.level);
    const radius = 3 + Math.min(3, this.level - 1);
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
