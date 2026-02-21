import { describe, expect, it } from 'vitest';
import {
  buildWaveQueue,
  getBossCount,
  getEnemyScaling,
  getSkyBomberCap,
  getWaveCount,
  getWaveWeights
} from '../../src/domain/wave-planner.js';
import { BOSS_SETTINGS, WAVE_SETTINGS } from '../../src/balance.js';

const createRng = (seed = 1) => {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

describe('wave planner', () => {
  it('caps wave count at the configured max', () => {
    expect(getWaveCount(1)).toBe(40);
    expect(getWaveCount(2)).toBe(48);
    expect(getWaveCount(6)).toBe(WAVE_SETTINGS.maxCount);
    expect(getWaveCount(20)).toBe(WAVE_SETTINGS.maxCount);
  });

  it('scales enemy health and speed per wave', () => {
    const wave2 = getEnemyScaling(2);
    expect(wave2.healthMultiplier).toBeCloseTo(1.2, 5);
    expect(wave2.speedMultiplier).toBeCloseTo(1.1, 5);

    const wave3 = getEnemyScaling(3);
    expect(wave3.healthMultiplier).toBeCloseTo(1.2 * 1.2, 5);
    expect(wave3.speedMultiplier).toBeCloseTo(1.1 * 1.1, 5);
  });

  it('returns the closest available weight table for later waves', () => {
    const wave1 = getWaveWeights(1);
    expect(wave1.STANDARD).toBeDefined();
    expect(wave1.FAST).toBeUndefined();
    expect(wave1.SKY_BOMBER).toBeUndefined();

    const wave3 = getWaveWeights(3);
    expect(wave3.FAST).toBeDefined();

    const wave20 = getWaveWeights(20);
    const wave12 = getWaveWeights(12);
    expect(wave20).toEqual(wave12);
  });

  it('caps sky bomber appearances from wave 3 and grows every two waves', () => {
    expect(getSkyBomberCap(1)).toBe(0);
    expect(getSkyBomberCap(2)).toBe(0);
    expect(getSkyBomberCap(3)).toBe(1);
    expect(getSkyBomberCap(4)).toBe(1);
    expect(getSkyBomberCap(5)).toBe(2);
    expect(getSkyBomberCap(6)).toBe(2);
    expect(getSkyBomberCap(7)).toBe(3);
  });

  it('computes boss counts from the start wave', () => {
    expect(getBossCount(6)).toBe(0);
    expect(getBossCount(7)).toBe(1);
    expect(getBossCount(9)).toBe(3);
  });

  it('builds a queue that matches count and boss distribution', () => {
    const rng = createRng(42);
    const wave = 8;
    const totalCount = getWaveCount(wave);
    const bossCount = Math.min(getBossCount(wave), totalCount);
    const queue = buildWaveQueue(wave, rng);

    expect(queue).toHaveLength(totalCount);
    expect(queue.filter((type) => type === BOSS_SETTINGS.type)).toHaveLength(bossCount);

    const bossIndexes = queue
      .map((type, index) => (type === BOSS_SETTINGS.type ? index : null))
      .filter((index) => index !== null);

    expect(bossIndexes).toHaveLength(bossCount);
    bossIndexes.forEach((index, i) => {
      const segmentStart = Math.floor((i * totalCount) / bossCount);
      const segmentEnd = Math.max(segmentStart, Math.floor(((i + 1) * totalCount) / bossCount) - 1);
      expect(index).toBeGreaterThanOrEqual(segmentStart);
      expect(index).toBeLessThanOrEqual(segmentEnd);
    });
  });

  it('enforces sky bomber per-wave cap in generated queues', () => {
    const rng = createRng(77);
    const wave2Queue = buildWaveQueue(2, rng);
    expect(wave2Queue.filter((type) => type === 'SKY_BOMBER')).toHaveLength(0);

    const wave3Queue = buildWaveQueue(3, createRng(78));
    expect(wave3Queue.filter((type) => type === 'SKY_BOMBER').length).toBeLessThanOrEqual(1);

    const wave5Queue = buildWaveQueue(5, createRng(79));
    expect(wave5Queue.filter((type) => type === 'SKY_BOMBER').length).toBeLessThanOrEqual(2);
  });
});
