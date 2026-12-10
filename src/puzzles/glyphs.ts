import { mulberry32, pick, shuffle } from '../utils/prng';

export const EGYPTIAN_ICONS = [
  'ankh',
  'eye_of_horus',
  'pyramids',
  'fanous',
  'cairo_tower',
  'palm_tree',
  'felucca',
  'lotus',
  'scarab',
  'kanaka',
  'bastet_cat',
  'crescent_star',
] as const;

export type EgyptianIcon = (typeof EGYPTIAN_ICONS)[number];

export const GLYPH_FRAMES = ['circle', 'diamond', 'cartouche'] as const;
export type GlyphFrame = (typeof GLYPH_FRAMES)[number];

export interface GlyphSpec {
  id: number;
  icon: EgyptianIcon;
  frame: GlyphFrame;
  hasSunDisc: boolean;
}

export interface GlyphPuzzle {
  allGlyphs: GlyphSpec[]; // 10 distinct glyphs (index === id)
  validIds: number[]; // 4 valid glyph ids
  infiltratorGrid: number[]; // 6 glyph ids (4 valid + 2 grid decoys)
  hackerChart: number[]; // 8 glyph ids (4 valid + 4 chart decoys)
  expectedOrder: number[]; // 4 valid ids in top-to-bottom hackerChart order
}

export function generateGlyphPuzzle(seed: number): GlyphPuzzle {
  const rng = mulberry32((seed ^ 0x1a2b3c4d) >>> 0);

  // Pick 8 distinct icons from the 12 curated Egyptian silhouettes
  const baseIcons = shuffle(rng, EGYPTIAN_ICONS).slice(0, 8);
  const baseSpecs: Array<Omit<GlyphSpec, 'id'>> = baseIcons.map((icon) => ({
    icon,
    frame: pick(rng, GLYPH_FRAMES),
    hasSunDisc: rng() < 0.5,
  }));

  // Create 2 intentional twin variants reusing 2 icons with different frame / sun-disc
  const twinSources = shuffle(rng, baseSpecs).slice(0, 2);
  const twins: Array<Omit<GlyphSpec, 'id'>> = twinSources.map((src) => {
    const otherFrames = GLYPH_FRAMES.filter((f) => f !== src.frame);
    const nextFrame = pick(rng, otherFrames);
    const nextSunDisc = rng() < 0.5 ? !src.hasSunDisc : src.hasSunDisc;
    return {
      icon: src.icon,
      frame: nextFrame,
      hasSunDisc: nextSunDisc,
    };
  });

  const combined = shuffle(rng, [...baseSpecs, ...twins]);
  const allGlyphs: GlyphSpec[] = combined.map((spec, id) => ({ id, ...spec }));

  const validIds = [0, 1, 2, 3];
  const infiltratorGrid = shuffle(rng, [0, 1, 2, 3, 4, 5]);
  const hackerChart = shuffle(rng, [0, 1, 2, 3, 6, 7, 8, 9]);
  const expectedOrder = hackerChart.filter((id) => validIds.includes(id));

  return {
    allGlyphs,
    validIds,
    infiltratorGrid,
    hackerChart,
    expectedOrder,
  };
}
