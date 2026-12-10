import { mulberry32, randInt } from '../utils/prng';

export interface ConstraintRule {
  id: string;
  description: string;
  check: (sliders: [number, number, number]) => boolean;
}

export interface FrequencyPuzzle {
  target: [number, number, number]; // [freq, phase, amp] each 0..100
  rule: ConstraintRule;
}

const RULES: Array<{
  id: string;
  description: string;
  check: (sliders: [number, number, number]) => boolean;
  sampleTarget: (rng: () => number) => [number, number, number];
}> = [
  {
    id: 'amp_max',
    description: 'حماية شغالة: خلي القوة أقل من 60%',
    check: ([, , amp]) => amp <= 60,
    sampleTarget: (rng) => [
      randInt(rng, 18, 86),
      randInt(rng, 12, 88),
      randInt(rng, 20, 52),
    ],
  },
  {
    id: 'freq_min',
    description: 'تشفير الإشارة: خلي التردد فوق 40%',
    check: ([freq]) => freq >= 40,
    sampleTarget: (rng) => [
      randInt(rng, 48, 88),
      randInt(rng, 12, 88),
      randInt(rng, 22, 86),
    ],
  },
  {
    id: 'phase_band',
    description: 'قفل الطور: خلي الطور بين 20% و 80%',
    check: ([, phase]) => phase >= 20 && phase <= 80,
    sampleTarget: (rng) => [
      randInt(rng, 18, 86),
      randInt(rng, 26, 74),
      randInt(rng, 22, 86),
    ],
  },
  {
    id: 'amp_min',
    description: 'تقوية البث: خلي القوة فوق 35%',
    check: ([, , amp]) => amp >= 35,
    sampleTarget: (rng) => [
      randInt(rng, 18, 86),
      randInt(rng, 12, 88),
      randInt(rng, 42, 86),
    ],
  },
];

export function generateFrequencyPuzzle(seed: number): FrequencyPuzzle {
  const rng = mulberry32((seed ^ 0x3c4d5e6f) >>> 0);
  const template = RULES[randInt(rng, 0, RULES.length - 1)];

  let target = template.sampleTarget(rng);
  let guard = 0;
  while (computeMatchPercent([50, 50, 50], target) >= 80 && guard < 20) {
    target = template.sampleTarget(rng);
    guard++;
  }

  return {
    target,
    rule: {
      id: template.id,
      description: template.description,
      check: template.check,
    },
  };
}

/** Sample normalized sine wave at t in [0, 1]. Returns value in [-1, 1]. */
export function sampleWave(
  sliders: [number, number, number],
  t: number
): number {
  const [freqSlider, phaseSlider, ampSlider] = sliders;
  const cycles = 1.2 + (freqSlider / 100) * 3.8; // 1.2 to 5.0 cycles
  const phaseRad = (phaseSlider / 100) * Math.PI * 2;
  const amp = 0.15 + (ampSlider / 100) * 0.8; // 0.15 to 0.95
  return amp * Math.sin(t * Math.PI * 2 * cycles + phaseRad);
}

/** Compute 0..100 match percentage between current and target waveforms. */
export function computeMatchPercent(
  current: [number, number, number],
  target: [number, number, number]
): number {
  const samples = 64;
  let sqErr = 0;
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const diff = sampleWave(current, t) - sampleWave(target, t);
    sqErr += diff * diff;
  }
  const rms = Math.sqrt(sqErr / samples);
  const score = Math.max(0, Math.min(100, Math.round((1 - rms / 0.95) * 100)));
  return score;
}
