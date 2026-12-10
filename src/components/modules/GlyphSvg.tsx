import type { GlyphSpec } from '../../puzzles/glyphs';

interface GlyphSvgProps {
  glyph: GlyphSpec;
  className?: string;
}

export function GlyphSvg({ glyph, className = 'w-14 h-14' }: GlyphSvgProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Optional Sun Disc centered above frame */}
      {glyph.hasSunDisc && (
        <circle cx="32" cy="5.5" r="3.2" fill="currentColor" stroke="none" />
      )}

      {/* Outer Frame */}
      {glyph.frame === 'circle' && (
        <circle cx="32" cy="35" r="22.5" strokeOpacity="0.6" strokeWidth="2.1" />
      )}
      {glyph.frame === 'diamond' && (
        <polygon
          points="32,10.5 56.5,35 32,59.5 7.5,35"
          strokeOpacity="0.6"
          strokeWidth="2.1"
        />
      )}
      {glyph.frame === 'cartouche' && (
        <g strokeOpacity="0.65" strokeWidth="2.1">
          <rect x="13.5" y="11" width="37" height="44" rx="18.5" />
          <line x1="16" y1="59" x2="48" y2="59" />
        </g>
      )}

      {/* 12 Egyptian Silhouettes */}
      {glyph.icon === 'ankh' && (
        <g>
          <path d="M32 32 C26.5 29.5 25.5 21 32 21 C38.5 21 37.5 29.5 32 32 Z" />
          <line x1="22" y1="33" x2="42" y2="33" />
          <line x1="32" y1="32" x2="32" y2="49" />
        </g>
      )}

      {glyph.icon === 'eye_of_horus' && (
        <g>
          <path d="M19 27 Q32 20 45 27" />
          <path d="M20 33 Q32 26 44 33 Q32 40 20 33 Z" />
          <circle cx="32" cy="33" r="2.6" fill="currentColor" stroke="none" />
          <line x1="29" y1="38" x2="29" y2="47" />
          <path d="M35 37 C37 42 42 46 44 43" />
        </g>
      )}

      {glyph.icon === 'pyramids' && (
        <g>
          <polygon points="18,45 28,25 38,45" />
          <polyline points="34,37 39,28 47,45 38,45" />
          <line x1="16" y1="45" x2="48" y2="45" />
        </g>
      )}

      {glyph.icon === 'fanous' && (
        <g>
          <circle cx="32" cy="19.5" r="2.2" />
          <path d="M26 26 Q32 20 38 26 Z" />
          <polygon points="24,26 40,26 37,42 27,42" />
          <line x1="32" y1="26" x2="32" y2="42" />
          <polygon points="27,42 37,42 40,48 24,48" />
        </g>
      )}

      {glyph.icon === 'cairo_tower' && (
        <g>
          <line x1="32" y1="18" x2="32" y2="23" />
          <path d="M25 23 L27 28 H37 L39 23 Q32 25 25 23 Z" />
          <path d="M28 28 L26 48 H38 L36 28" />
          <line x1="27.5" y1="34" x2="36.5" y2="39" strokeWidth="1.8" />
          <line x1="36.5" y1="34" x2="27.5" y2="39" strokeWidth="1.8" />
          <line x1="27" y1="41" x2="37" y2="46" strokeWidth="1.8" />
          <line x1="37" y1="41" x2="27" y2="46" strokeWidth="1.8" />
        </g>
      )}

      {glyph.icon === 'palm_tree' && (
        <g>
          <path d="M30 48 Q33 38 32 29" />
          <path d="M32 29 Q25 23 20 28" />
          <path d="M32 29 Q26 20 23 22" />
          <path d="M32 29 Q32 19 33 21" />
          <path d="M32 29 Q38 20 42 23" />
          <path d="M32 29 Q39 24 44 30" />
          <line x1="25" y1="48" x2="37" y2="48" />
        </g>
      )}

      {glyph.icon === 'felucca' && (
        <g>
          <path d="M20 42 Q32 49 44 42 H20 Z" />
          <line x1="32" y1="21" x2="32" y2="42" />
          <polygon points="32,21 43,39 23,39" />
        </g>
      )}

      {glyph.icon === 'lotus' && (
        <g>
          <path d="M32 21 Q38 29 32 40 Q26 29 32 21 Z" />
          <path d="M29 39 Q20 35 20 26 Q26 28 30 35" />
          <path d="M35 39 Q44 35 44 26 Q38 28 34 35" />
          <line x1="32" y1="40" x2="32" y2="48" />
          <line x1="26" y1="44" x2="38" y2="44" />
        </g>
      )}

      {glyph.icon === 'scarab' && (
        <g>
          <ellipse cx="32" cy="36" rx="4.5" ry="7" />
          <path d="M29 29 Q32 25 35 29" />
          <path d="M28 26 L26 23" />
          <path d="M36 26 L38 23" />
          <path d="M27.5 32 Q19 29 19 36 Q23 39 27.5 38" />
          <path d="M36.5 32 Q45 29 45 36 Q41 39 36.5 38" />
          <line x1="27" y1="42" x2="23" y2="46" />
          <line x1="37" y1="42" x2="41" y2="46" />
        </g>
      )}

      {glyph.icon === 'kanaka' && (
        <g>
          <path d="M25 26 L23 45 H36 L34 26 Z" />
          <path d="M25 26 L21 24 L24.5 29" />
          <line x1="35" y1="30" x2="45" y2="23" />
          <circle cx="45.5" cy="22.5" r="1.3" fill="currentColor" stroke="none" />
        </g>
      )}

      {glyph.icon === 'bastet_cat' && (
        <g>
          <polyline points="27,27 27,20 31,24 34,24 38,20 38,27" />
          <path d="M27 27 C24 31 24 38 26 47 H38 C39 40 38 33 38 27" />
          <path d="M38 47 Q45 46 44 37 Q43 34 41 36" />
          <circle cx="30.5" cy="28.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="34.5" cy="28.5" r="1" fill="currentColor" stroke="none" />
        </g>
      )}

      {glyph.icon === 'crescent_star' && (
        <g>
          <path d="M33 22 A12 12 0 1 0 38 45 A9.5 9.5 0 1 1 33 22 Z" />
          <polygon points="40,26 41.6,30.2 46,30.4 42.5,33.2 43.7,37.5 40,35 36.3,37.5 37.5,33.2 34,30.4 38.4,30.2" />
        </g>
      )}
    </svg>
  );
}
