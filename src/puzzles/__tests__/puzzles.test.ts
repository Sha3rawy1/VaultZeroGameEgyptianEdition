import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../utils/prng';
import {
  computeMatchPercent,
  generateFrequencyPuzzle,
} from '../frequency';
import {
  EGYPTIAN_ICONS,
  generateGlyphPuzzle,
  GLYPH_FRAMES,
} from '../glyphs';
import {
  findShortestPath,
  generateMazePuzzle,
  GRID_SIZE,
} from '../maze';
import { evaluateVaultFrame, generateVaultPuzzle } from '../vault';

describe('PRNG determinism', () => {
  it('produces identical sequences for identical seeds and differs for distinct seeds', () => {
    const a1 = mulberry32(424242);
    const a2 = mulberry32(424242);
    const b = mulberry32(999999);

    const seqA1 = Array.from({ length: 12 }, () => a1());
    const seqA2 = Array.from({ length: 12 }, () => a2());
    const seqB = Array.from({ length: 12 }, () => b());

    expect(seqA1).toEqual(seqA2);
    expect(seqA1).not.toEqual(seqB);
  });
});

describe('Module 1: Cartouche Lock (Egyptian Glyphs)', () => {
  it('generates 10 unique Egyptian glyphs (8 icons + 2 twin variants) and exact 4-item order', () => {
    for (let seed = 100; seed < 120; seed++) {
      const p1 = generateGlyphPuzzle(seed);
      const p2 = generateGlyphPuzzle(seed);
      expect(p1).toEqual(p2);

      expect(p1.allGlyphs).toHaveLength(10);
      for (const g of p1.allGlyphs) {
        expect(EGYPTIAN_ICONS).toContain(g.icon);
        expect(GLYPH_FRAMES).toContain(g.frame);
        expect(typeof g.hasSunDisc).toBe('boolean');
      }

      const uniqueTuples = new Set(
        p1.allGlyphs.map((g) => `${g.icon}:${g.frame}:${g.hasSunDisc}`)
      );
      expect(uniqueTuples.size).toBe(10);

      const distinctIcons = new Set(p1.allGlyphs.map((g) => g.icon));
      expect(distinctIcons.size).toBe(8);

      expect(p1.infiltratorGrid).toHaveLength(6);
      expect(p1.hackerChart).toHaveLength(8);
      expect(p1.validIds).toHaveLength(4);
      expect(p1.expectedOrder).toHaveLength(4);

      for (const id of p1.expectedOrder) {
        expect(p1.infiltratorGrid).toContain(id);
        expect(p1.hackerChart).toContain(id);
      }

      const chartIndices = p1.expectedOrder.map((id) =>
        p1.hackerChart.indexOf(id)
      );
      for (let i = 1; i < chartIndices.length; i++) {
        expect(chartIndices[i]).toBeGreaterThan(chartIndices[i - 1]);
      }
    }
  });
});

describe('Module 2: Laser Grid 5x5 Maze', () => {
  it('always generates a solvable 5x5 maze (>= 5 steps) with 3 distinct non-overlapping beacons', () => {
    expect(GRID_SIZE).toBe(5);
    for (let seed = 1; seed <= 50; seed++) {
      const maze = generateMazePuzzle(seed * 7919);
      expect(maze.size).toBe(5);
      expect(maze.start).not.toEqual(maze.exit);

      const path = findShortestPath(maze, maze.start, maze.exit);
      expect(path).not.toBeNull();
      // path includes start + exit, so length >= 6 guarantees >= 5 steps
      expect(path!.length).toBeGreaterThanOrEqual(6);

      expect(maze.beacons).toHaveLength(3);
      const coords = new Set(maze.beacons.map((b) => `${b.x},${b.y}`));
      expect(coords.size).toBe(3);
      for (const b of maze.beacons) {
        expect({ x: b.x, y: b.y }).not.toEqual(maze.start);
        expect({ x: b.x, y: b.y }).not.toEqual(maze.exit);
      }
    }
  });
});

describe('Module 3: Frequency Spoofer (Egyptian Arabic Rules)', () => {
  it('ensures target wave satisfies its Arabic firewall constraint and scores 100%', () => {
    for (let seed = 200; seed < 230; seed++) {
      const freq = generateFrequencyPuzzle(seed);
      expect(freq.rule.description).toMatch(/[\u0600-\u06FF]/);
      expect(freq.rule.check(freq.target)).toBe(true);
      expect(computeMatchPercent(freq.target, freq.target)).toBe(100);
      expect(computeMatchPercent([50, 50, 50], freq.target)).toBeLessThan(92);
    }
  });
});

describe('Module 4: Vault Override', () => {
  it('keeps needle and safe zone bounds within 0..100', () => {
    const vault = generateVaultPuzzle(777);
    for (let t = 0; t <= 20; t += 0.25) {
      const frame = evaluateVaultFrame(vault, t);
      expect(frame.needlePos).toBeGreaterThanOrEqual(0);
      expect(frame.needlePos).toBeLessThanOrEqual(100);
      expect(frame.safeStart).toBeGreaterThanOrEqual(0);
      expect(frame.safeEnd).toBeLessThanOrEqual(100);
      expect(frame.safeEnd).toBeGreaterThan(frame.safeStart);
    }
  });
});
