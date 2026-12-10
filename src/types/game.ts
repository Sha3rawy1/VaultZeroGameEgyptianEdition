export type GameMode = 'rush' | 'cozy';
export type GameStatus = 'lobby' | 'playing' | 'won' | 'lost';
export type Role = 'infiltrator' | 'hacker';
export type ModuleIndex = 0 | 1 | 2 | 3;

export interface MazePosition {
  x: number;
  y: number;
}

export interface MazeWallPing {
  x: number;
  y: number;
  ts: number;
}

export interface RoomState {
  symbolClicks: number[];
  mazePos: MazePosition;
  mazeWallPing?: MazeWallPing | null;
  sliders: [number, number, number];
  buttonHeld: boolean;
  charge: number;
}

export interface RoomData {
  seed: number;
  mode: GameMode;
  status: GameStatus;
  startedAt: number | null;
  endedAt?: number | null;
  strikes: number;
  players: {
    infiltrator: boolean;
    hacker: boolean;
  };
  activeModule: ModuleIndex;
  solved: [boolean, boolean, boolean, boolean];
  roleSwapEpoch?: number;
  state: RoomState;
}

export const RUSH_DURATION_MS = 5 * 60 * 1000;
export const RUSH_MAX_STRIKES = 3;
