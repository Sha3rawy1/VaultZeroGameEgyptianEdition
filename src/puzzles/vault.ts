import { mulberry32, randInt } from '../utils/prng';

export interface VaultPuzzle {
  needleSpeed: number; // rad/sec
  needleWobble: number; // secondary harmonic weight
  safeZoneWidth: number; // percentage of bar width (e.g., 28)
  safeZoneSpeed: number; // rad/sec
  initialSafePhase: number;
}

export interface VaultFrame {
  needlePos: number; // 0..100
  safeStart: number; // 0..100
  safeEnd: number; // 0..100
  inSafeZone: boolean;
}

export function generateVaultPuzzle(seed: number): VaultPuzzle {
  const rng = mulberry32((seed ^ 0x4d5e6f70) >>> 0);
  return {
    needleSpeed: 1.55 + rng() * 0.45,
    needleWobble: 0.14 + rng() * 0.1,
    safeZoneWidth: randInt(rng, 25, 30),
    safeZoneSpeed: 0.48 + rng() * 0.25,
    initialSafePhase: rng() * Math.PI * 2,
  };
}

export function evaluateVaultFrame(
  config: VaultPuzzle,
  elapsedSec: number
): VaultFrame {
  const rawNeedle =
    Math.sin(elapsedSec * config.needleSpeed) * (1 - config.needleWobble) +
    Math.sin(elapsedSec * config.needleSpeed * 2.15 + 0.9) *
      config.needleWobble;
  const needlePos = Math.max(2, Math.min(98, 50 + rawNeedle * 45));

  const halfWidth = config.safeZoneWidth / 2;
  const maxTravel = 50 - halfWidth - 4;
  const safeCenter =
    50 +
    Math.sin(elapsedSec * config.safeZoneSpeed + config.initialSafePhase) *
      maxTravel;
  const safeStart = Math.max(0, safeCenter - halfWidth);
  const safeEnd = Math.min(100, safeCenter + halfWidth);

  const inSafeZone = needlePos >= safeStart && needlePos <= safeEnd;
  return { needlePos, safeStart, safeEnd, inSafeZone };
}
