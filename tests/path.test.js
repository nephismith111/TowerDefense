import { describe, expect, it } from 'vitest';
import { expandPathToCells, generateOrthogonalPath } from '../src/utils/path.js';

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

describe('orthogonal path generator', () => {
  it('creates an orthogonal path from left to right within bounds', () => {
    const width = 1040;
    const height = 780;
    const gridSize = 40;
    const path = generateOrthogonalPath({
      width,
      height,
      gridSize,
      random: createRng(42)
    });

    expect(path.length).toBeGreaterThan(2);
    expect(path[0].x).toBe(0);
    expect(path[path.length - 1].x).toBe(width);

    for (let i = 0; i < path.length; i += 1) {
      expect(path[i].x % gridSize).toBe(0);
      expect(path[i].y % gridSize).toBe(0);
      expect(path[i].x).toBeGreaterThanOrEqual(0);
      expect(path[i].x).toBeLessThanOrEqual(width);
      expect(path[i].y).toBeGreaterThanOrEqual(0);
      expect(path[i].y).toBeLessThanOrEqual(height);
    }

    for (let i = 0; i < path.length - 1; i += 1) {
      const start = path[i];
      const end = path[i + 1];
      const isOrthogonal = start.x === end.x || start.y === end.y;
      expect(isOrthogonal).toBe(true);
    }
  });

  it('maintains a padding margin so the route does not touch itself', () => {
    const gridSize = 40;
    const selfPadding = 2;
    const tailExclusion = selfPadding + 1;
    const path = generateOrthogonalPath({
      width: 1040,
      height: 780,
      gridSize,
      selfPadding,
      random: createRng(7)
    });
    const cells = expandPathToCells(path, gridSize);

    const uniqueCells = new Set(cells.map((cell) => `${cell.col},${cell.row}`));
    expect(uniqueCells.size).toBe(cells.length);

    for (let i = 0; i < cells.length; i += 1) {
      const upper = Math.max(0, i - tailExclusion);
      for (let j = 0; j < upper; j += 1) {
        const dc = Math.abs(cells[i].col - cells[j].col);
        const dr = Math.abs(cells[i].row - cells[j].row);
        const tooClose = dc <= selfPadding && dr <= selfPadding;
        expect(tooClose).toBe(false);
      }
    }
  });

  it('wanders with a minimum amount of vertical motion', () => {
    const path = generateOrthogonalPath({
      width: 1040,
      height: 780,
      gridSize: 40,
      minVerticalMoves: 6,
      random: createRng(99)
    });
    const cells = expandPathToCells(path, 40);
    let verticalMoves = 0;
    for (let i = 1; i < cells.length; i += 1) {
      if (cells[i].row !== cells[i - 1].row) {
        verticalMoves += 1;
      }
    }
    expect(verticalMoves).toBeGreaterThanOrEqual(6);
  });
});
