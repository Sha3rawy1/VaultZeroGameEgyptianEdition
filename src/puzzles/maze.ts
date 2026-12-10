import type { MazePosition } from '../types/game';
import { mulberry32, pick, randInt, shuffle } from '../utils/prng';

export const GRID_SIZE = 5;

export interface CellWalls {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface MazeCell {
  x: number;
  y: number;
  walls: CellWalls;
}

export type BeaconColor = 'cyan' | 'amber' | 'magenta';

export interface Beacon {
  x: number;
  y: number;
  color: BeaconColor;
  label: string;
}

export type MoveDirection = 'up' | 'down' | 'left' | 'right';

export interface MazePuzzle {
  size: number;
  grid: MazeCell[][]; // grid[y][x]
  start: MazePosition;
  exit: MazePosition;
  beacons: Beacon[];
}

function manhattan(a: MazePosition, b: MazePosition): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function hasReachableDistance(dist: number[][], minSteps: number): boolean {
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (dist[y][x] >= minSteps) return true;
    }
  }
  return false;
}

export function generateMazePuzzle(seed: number): MazePuzzle {
  const rng = mulberry32((seed ^ 0x2b3c4d5e) >>> 0);

  const grid: MazeCell[][] = Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_, x) => ({
      x,
      y,
      walls: { top: true, right: true, bottom: true, left: true },
    }))
  );

  // Randomized DFS spanning tree
  const visited = Array.from({ length: GRID_SIZE }, () =>
    Array<boolean>(GRID_SIZE).fill(false)
  );
  const startBuild: MazePosition = {
    x: randInt(rng, 0, GRID_SIZE - 1),
    y: randInt(rng, 0, GRID_SIZE - 1),
  };
  const stack: MazePosition[] = [startBuild];
  visited[startBuild.y][startBuild.x] = true;

  const dirs: Array<{
    dx: number;
    dy: number;
    fromWall: keyof CellWalls;
    toWall: keyof CellWalls;
  }> = [
    { dx: 0, dy: -1, fromWall: 'top', toWall: 'bottom' },
    { dx: 1, dy: 0, fromWall: 'right', toWall: 'left' },
    { dx: 0, dy: 1, fromWall: 'bottom', toWall: 'top' },
    { dx: -1, dy: 0, fromWall: 'left', toWall: 'right' },
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors = shuffle(rng, dirs).filter((d) => {
      const nx = curr.x + d.dx;
      const ny = curr.y + d.dy;
      return (
        nx >= 0 &&
        nx < GRID_SIZE &&
        ny >= 0 &&
        ny < GRID_SIZE &&
        !visited[ny][nx]
      );
    });

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const chosen = neighbors[0];
    const nx = curr.x + chosen.dx;
    const ny = curr.y + chosen.dy;
    grid[curr.y][curr.x].walls[chosen.fromWall] = false;
    grid[ny][nx].walls[chosen.toWall] = false;
    visited[ny][nx] = true;
    stack.push({ x: nx, y: ny });
  }

  // Pick start corner/edge or interior cell with guaranteed >=5 step reachability
  let start: MazePosition = {
    x: randInt(rng, 0, GRID_SIZE - 1),
    y: randInt(rng, 0, GRID_SIZE - 1),
  };
  let initialDist = computeDistances(grid, start);
  if (!hasReachableDistance(initialDist, 5)) {
    // Fallback to a corner so BFS distance is always rich on 5x5
    start = { x: 0, y: 0 };
    initialDist = computeDistances(grid, start);
  }

  // Open up to 5 extra internal walls for more forgiving corridors,
  // preserving at least one tile >= 5 steps from start.
  let extraOpened = 0;
  let attempts = 0;
  while (extraOpened < 5 && attempts < 60) {
    attempts++;
    const x = randInt(rng, 0, GRID_SIZE - 1);
    const y = randInt(rng, 0, GRID_SIZE - 1);
    const d = pick(rng, dirs);
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
    if (!grid[y][x].walls[d.fromWall]) continue;

    grid[y][x].walls[d.fromWall] = false;
    grid[ny][nx].walls[d.toWall] = false;
    const nextDist = computeDistances(grid, start);
    if (hasReachableDistance(nextDist, 5)) {
      extraOpened++;
    } else {
      // Revert if opening collapsed shortest paths below 5 steps
      grid[y][x].walls[d.fromWall] = true;
      grid[ny][nx].walls[d.toWall] = true;
    }
  }

  const dist = computeDistances(grid, start);
  const idealCandidates: MazePosition[] = [];
  const fivePlusCandidates: MazePosition[] = [];
  let maxDist = 0;
  let farthest: MazePosition = {
    x: (start.x + 2) % GRID_SIZE,
    y: (start.y + 2) % GRID_SIZE,
  };

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const d = dist[y][x];
      if (d > maxDist) {
        maxDist = d;
        farthest = { x, y };
      }
      if (d >= 5 && d <= 7) {
        idealCandidates.push({ x, y });
      }
      if (d >= 5) {
        fivePlusCandidates.push({ x, y });
      }
    }
  }

  const exit =
    idealCandidates.length > 0
      ? pick(rng, idealCandidates)
      : fivePlusCandidates.length > 0
      ? pick(rng, fivePlusCandidates)
      : farthest;

  // Place 3 distinct colored beacons on non-start, non-exit tiles
  const pool: MazePosition[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (
        (x === start.x && y === start.y) ||
        (x === exit.x && y === exit.y)
      ) {
        continue;
      }
      pool.push({ x, y });
    }
  }

  const shuffledPool = shuffle(rng, pool);
  const chosenBeacons: MazePosition[] = [];
  for (const cand of shuffledPool) {
    if (chosenBeacons.length === 0) {
      chosenBeacons.push(cand);
    } else if (chosenBeacons.every((b) => manhattan(b, cand) >= 2)) {
      chosenBeacons.push(cand);
    }
    if (chosenBeacons.length === 3) break;
  }
  for (const cand of shuffledPool) {
    if (chosenBeacons.length === 3) break;
    if (!chosenBeacons.some((b) => b.x === cand.x && b.y === cand.y)) {
      chosenBeacons.push(cand);
    }
  }

  const beaconDefs: Array<{ color: BeaconColor; label: string }> = [
    { color: 'cyan', label: 'سماوي' },
    { color: 'amber', label: 'ذهبي' },
    { color: 'magenta', label: 'بنفسجي' },
  ];

  const beacons: Beacon[] = beaconDefs.map((def, idx) => ({
    x: chosenBeacons[idx].x,
    y: chosenBeacons[idx].y,
    color: def.color,
    label: def.label,
  }));

  return {
    size: GRID_SIZE,
    grid,
    start,
    exit,
    beacons,
  };
}

function computeDistances(grid: MazeCell[][], origin: MazePosition): number[][] {
  const dist = Array.from({ length: GRID_SIZE }, () =>
    Array<number>(GRID_SIZE).fill(-1)
  );
  const queue: MazePosition[] = [origin];
  dist[origin.y][origin.x] = 0;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const cell = grid[curr.y][curr.x];
    const nexts: Array<{ blocked: boolean; x: number; y: number }> = [
      { blocked: cell.walls.top, x: curr.x, y: curr.y - 1 },
      { blocked: cell.walls.right, x: curr.x + 1, y: curr.y },
      { blocked: cell.walls.bottom, x: curr.x, y: curr.y + 1 },
      { blocked: cell.walls.left, x: curr.x - 1, y: curr.y },
    ];
    for (const n of nexts) {
      if (
        !n.blocked &&
        n.x >= 0 &&
        n.x < GRID_SIZE &&
        n.y >= 0 &&
        n.y < GRID_SIZE &&
        dist[n.y][n.x] === -1
      ) {
        dist[n.y][n.x] = dist[curr.y][curr.x] + 1;
        queue.push({ x: n.x, y: n.y });
      }
    }
  }

  return dist;
}

export function canMove(
  puzzle: MazePuzzle,
  from: MazePosition,
  dir: MoveDirection
): { allowed: boolean; next: MazePosition } {
  const cell = puzzle.grid[from.y]?.[from.x];
  if (!cell) return { allowed: false, next: from };

  if (dir === 'up') {
    if (cell.walls.top || from.y <= 0) return { allowed: false, next: from };
    return { allowed: true, next: { x: from.x, y: from.y - 1 } };
  }
  if (dir === 'down') {
    if (cell.walls.bottom || from.y >= puzzle.size - 1)
      return { allowed: false, next: from };
    return { allowed: true, next: { x: from.x, y: from.y + 1 } };
  }
  if (dir === 'left') {
    if (cell.walls.left || from.x <= 0) return { allowed: false, next: from };
    return { allowed: true, next: { x: from.x - 1, y: from.y } };
  }
  if (cell.walls.right || from.x >= puzzle.size - 1)
    return { allowed: false, next: from };
  return { allowed: true, next: { x: from.x + 1, y: from.y } };
}

export function findShortestPath(
  puzzle: MazePuzzle,
  from: MazePosition,
  to: MazePosition
): MazePosition[] | null {
  const parent = new Map<string, MazePosition | null>();
  const key = (p: MazePosition) => `${p.x},${p.y}`;
  const queue: MazePosition[] = [from];
  parent.set(key(from), null);

  const dirs: MoveDirection[] = ['up', 'right', 'down', 'left'];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.x === to.x && curr.y === to.y) {
      const path: MazePosition[] = [];
      let cur: MazePosition | null = curr;
      while (cur) {
        path.unshift(cur);
        cur = parent.get(key(cur)) ?? null;
      }
      return path;
    }

    for (const dir of dirs) {
      const res = canMove(puzzle, curr, dir);
      if (res.allowed && !parent.has(key(res.next))) {
        parent.set(key(res.next), curr);
        queue.push(res.next);
      }
    }
  }

  return null;
}
