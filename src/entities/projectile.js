import { Logger } from '../core/logger.js';
import { getGame } from '../state/global-game.js';

const DEFAULT_SPEED = 5;
const SPLASH_RADIUS = 30;

export class Projectile {
  constructor(x, y, target, damage, type = 'standard') {
    this.x = x;
    this.y = y;
    this.target = target;
    this.damage = damage;
    this.speed = DEFAULT_SPEED;
    this.type = type;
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
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}
