import type { RoomState } from '../types/game';
import { generateFrequencyPuzzle, type FrequencyPuzzle } from './frequency';
import { generateGlyphPuzzle, type GlyphPuzzle } from './glyphs';
import { generateMazePuzzle, type MazePuzzle } from './maze';
import { generateVaultPuzzle, type VaultPuzzle } from './vault';

export interface HeistPuzzles {
  glyphs: GlyphPuzzle;
  maze: MazePuzzle;
  frequency: FrequencyPuzzle;
  vault: VaultPuzzle;
}

export function generateHeistPuzzles(seed: number): HeistPuzzles {
  return {
    glyphs: generateGlyphPuzzle(seed),
    maze: generateMazePuzzle(seed),
    frequency: generateFrequencyPuzzle(seed),
    vault: generateVaultPuzzle(seed),
  };
}

export function createInitialRoomState(seed: number): RoomState {
  const maze = generateMazePuzzle(seed);
  return {
    symbolClicks: [],
    mazePos: { ...maze.start },
    mazeWallPing: null,
    sliders: [50, 50, 50],
    buttonHeld: false,
    charge: 0,
  };
}
