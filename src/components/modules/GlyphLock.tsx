import { CheckCircle2, Fingerprint, ListOrdered } from 'lucide-react';
import type { GlyphPuzzle } from '../../puzzles/glyphs';
import { sound } from '../../services/sound';
import { patchRoom, patchState } from '../../services/sync';
import type { Role, RoomData } from '../../types/game';
import { GlyphSvg } from './GlyphSvg';

interface GlyphLockProps {
  roomCode: string;
  room: RoomData;
  role: Role;
  puzzle: GlyphPuzzle;
}

function CornerTicks({ colorClass }: { colorClass: string }) {
  return (
    <>
      <span
        className={`pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t-2 border-l-2 rounded-tl-[2px] ${colorClass}`}
      />
      <span
        className={`pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t-2 border-r-2 rounded-tr-[2px] ${colorClass}`}
      />
      <span
        className={`pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b-2 border-l-2 rounded-bl-[2px] ${colorClass}`}
      />
      <span
        className={`pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b-2 border-r-2 rounded-br-[2px] ${colorClass}`}
      />
    </>
  );
}

export function GlyphLock({ roomCode, room, role, puzzle }: GlyphLockProps) {
  const clicks = room.state.symbolClicks;
  const isSolved = room.solved[0];

  const handleGlyphPress = async (glyphId: number) => {
    if (role !== 'infiltrator' || isSolved || room.status !== 'playing') return;
    const expectedNext = puzzle.expectedOrder[clicks.length];

    if (glyphId === expectedNext) {
      const nextClicks = [...clicks, glyphId];
      if (nextClicks.length >= puzzle.expectedOrder.length) {
        const nextSolved = [...room.solved] as RoomData['solved'];
        nextSolved[0] = true;
        await patchRoom(roomCode, {
          solved: nextSolved,
          state: { ...room.state, symbolClicks: nextClicks },
        });
      } else {
        sound.playClick();
        await patchState(roomCode, { symbolClicks: nextClicks });
      }
    } else {
      await patchRoom(roomCode, {
        strikes: room.strikes + 1,
        state: { ...room.state, symbolClicks: [] },
      });
    }
  };

  if (role === 'infiltrator') {
    return (
      <div className="flex flex-col gap-4 select-none">
        <div className="flex items-center justify-between bg-[#131B2E] border border-[#F59E0B]/35 rounded-xl p-3.5 shadow-[0_0_18px_rgba(245,158,11,0.08)]">
          <div className="flex items-center gap-2.5">
            <Fingerprint className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <div>
              <div className="text-[11px] font-bold text-[#F59E0B]/85">
                خزنة القاهرة // ختم الأمان
              </div>
              <h2 className="text-base font-extrabold text-amber-300">
                قفل الخرطوش
              </h2>
              <p className="text-xs text-slate-300">
                اوصف الرموز والإطار للعقل المدبر، واضغط الـ 4 أختام بالترتيب.
              </p>
            </div>
          </div>
          <div
            dir="ltr"
            className="font-mono text-sm font-bold text-amber-300 bg-amber-500/10 border border-[#F59E0B]/40 px-2.5 py-1 rounded-lg shrink-0"
          >
            {clicks.length}/4
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {puzzle.infiltratorGrid.map((glyphId) => {
            const glyph = puzzle.allGlyphs[glyphId];
            const clickIndex = clicks.indexOf(glyphId);
            const isActivated = clickIndex !== -1;

            return (
              <button
                key={glyphId}
                type="button"
                disabled={isActivated || isSolved}
                onClick={() => handleGlyphPress(glyphId)}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative min-h-[118px] rounded-2xl border-2 flex items-center justify-center p-4 transition-all touch-none select-none active:scale-95 ${
                  isActivated
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
                    : 'bg-[#131B2E] border-[#F59E0B]/35 text-amber-300 hover:border-[#F59E0B]/80 active:bg-amber-500/10 shadow-[inset_0_0_18px_rgba(245,158,11,0.06)]'
                }`}
              >
                <CornerTicks
                  colorClass={
                    isActivated
                      ? 'border-emerald-400/70'
                      : 'border-[#F59E0B]/45'
                  }
                />
                {isActivated && (
                  <span
                    dir="ltr"
                    className="absolute top-2.5 right-2.5 font-mono text-xs font-bold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />#{clickIndex + 1}
                  </span>
                )}
                <GlyphSvg glyph={glyph} className="w-16 h-16" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Hacker View
  return (
    <div className="flex flex-col gap-4 select-none">
      <div className="flex items-center justify-between bg-[#131B2E] border border-[#22D3EE]/35 rounded-xl p-3.5 shadow-[0_0_18px_rgba(34,211,238,0.08)]">
        <div className="flex items-center gap-2.5">
          <ListOrdered className="w-5 h-5 text-[#22D3EE] shrink-0" />
          <div>
            <div className="text-[11px] font-bold text-[#22D3EE]/85">
              خزنة القاهرة // ختم الأمان
            </div>
            <h2 className="text-base font-extrabold text-cyan-300">
              قفل الخرطوش
            </h2>
            <p className="text-xs text-slate-300">
              طابق وصف المُقتحم مع القائمة من فوق لتحت (من 1 لـ 8).
            </p>
          </div>
        </div>
        <div dir="ltr" className="flex items-center gap-1.5 shrink-0">
          {[0, 1, 2, 3].map((step) => (
            <span
              key={step}
              className={`w-3.5 h-3.5 rounded-sm border transition-all ${
                step < clicks.length
                  ? 'bg-emerald-400 border-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                  : 'bg-slate-800 border-slate-600'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {puzzle.hackerChart.map((glyphId, index) => {
          const glyph = puzzle.allGlyphs[glyphId];
          const confirmedStep = clicks.indexOf(glyphId);
          const isConfirmed = confirmedStep !== -1;

          return (
            <div
              key={glyphId}
              className={`relative rounded-xl border p-3 flex flex-col items-center justify-center gap-1.5 transition-all ${
                isConfirmed
                  ? 'bg-emerald-500/15 border-emerald-400/80 text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.22)]'
                  : 'bg-[#131B2E] border-[#22D3EE]/30 text-cyan-300 shadow-[inset_0_0_16px_rgba(34,211,238,0.05)]'
              }`}
            >
              <CornerTicks
                colorClass={
                  isConfirmed
                    ? 'border-emerald-400/60'
                    : index % 2 === 0
                    ? 'border-[#22D3EE]/40'
                    : 'border-[#F59E0B]/35'
                }
              />
              <div
                dir="ltr"
                className="w-full flex items-center justify-between font-mono text-xs px-1"
              >
                <span className="text-slate-400 font-semibold">
                  #{index + 1}
                </span>
                {isConfirmed && (
                  <span className="font-sans text-[11px] text-emerald-300 font-bold">
                    تم #{confirmedStep + 1}
                  </span>
                )}
              </div>
              <GlyphSvg glyph={glyph} className="w-14 h-14" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
