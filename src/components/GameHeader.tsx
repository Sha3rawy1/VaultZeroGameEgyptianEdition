import { Check, Copy, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { sound } from '../services/sound';
import { isFirebaseMode, patchRoom } from '../services/sync';
import {
  RUSH_DURATION_MS,
  RUSH_MAX_STRIKES,
  type ModuleIndex,
  type Role,
  type RoomData,
} from '../types/game';

interface GameHeaderProps {
  roomCode: string;
  room: RoomData;
  role: Role;
  muted: boolean;
  onToggleMute: () => void;
}

const MODULES: Array<{ index: ModuleIndex; label: string }> = [
  { index: 0, label: '1. قفل الخرطوش' },
  { index: 1, label: '2. شبكة الليزر' },
  { index: 2, label: '3. ظبط الموجة' },
  { index: 3, label: '4. فتح الخزنة' },
];

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHeader({
  roomCode,
  room,
  role,
  muted,
  onToggleMute,
}: GameHeaderProps) {
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const elapsed = room.startedAt ? Math.max(0, now - room.startedAt) : 0;
  const remaining = Math.max(0, RUSH_DURATION_MS - elapsed);
  const rushLow = room.mode === 'rush' && remaining < 60_000;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  const selectModule = (idx: ModuleIndex) => {
    if (room.solved[idx] || room.activeModule === idx) return;
    sound.playClick();
    void patchRoom(roomCode, { activeModule: idx });
  };

  return (
    <header className="flex flex-col gap-3 select-none">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131B2E] border border-[#F59E0B]/30 rounded-2xl p-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            dir="ltr"
            onClick={copyCode}
            className="min-h-[44px] px-3 rounded-xl bg-[#0B1020] border border-slate-700 font-mono text-sm font-bold tracking-widest text-slate-200 flex items-center gap-1.5 active:scale-95"
            title="نسخ كود الأوضة"
          >
            <span>{copied ? 'الكود اتنسخ!' : roomCode}</span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          <span
            className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border ${
              role === 'infiltrator'
                ? 'bg-amber-500/15 text-amber-300 border-[#F59E0B]/45'
                : 'bg-cyan-500/15 text-cyan-300 border-[#22D3EE]/45'
            }`}
          >
            {role === 'infiltrator' ? 'المُقتحم' : 'العقل المدبر'}
          </span>

          <span className="hidden sm:inline-block text-[11px] font-bold px-2 py-1 rounded bg-slate-800 text-slate-300">
            {isFirebaseMode() ? 'أونلاين' : 'محلي'}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Timer */}
          <div
            dir="ltr"
            className={`font-mono text-sm sm:text-base font-bold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
              rushLow
                ? 'bg-red-500/15 text-red-400 border-red-500/50 animate-pulse'
                : 'bg-[#0B1020] text-slate-100 border-slate-700'
            }`}
          >
            {room.mode === 'rush' ? (
              formatTime(remaining)
            ) : (
              <>
                <span className="font-sans text-[11px] font-bold text-emerald-400">
                  روقان
                </span>
                <span>{formatTime(elapsed)}</span>
              </>
            )}
          </div>

          {/* Strikes */}
          {room.mode === 'rush' ? (
            <div
              className="flex items-center gap-2 bg-[#0B1020] border border-slate-700 px-2.5 py-2 rounded-xl"
              aria-label={`غلطات: ${room.strikes} من ${RUSH_MAX_STRIKES}`}
            >
              <span className="text-[11px] font-bold text-slate-400 hidden sm:inline">
                غلطات
              </span>
              <div dir="ltr" className="flex items-center gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 rotate-45 rounded-[2px] border transition-all ${
                      i < room.strikes
                        ? 'bg-red-500 border-red-300 shadow-[0_0_8px_rgba(239,68,68,0.85)]'
                        : 'bg-slate-800 border-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs font-bold px-2.5 py-2 rounded-xl bg-[#0B1020] border border-slate-700 text-red-300 flex items-center gap-1.5">
              <span>غلطات:</span>
              <span dir="ltr" className="font-mono">
                {room.strikes}
              </span>
            </div>
          )}

          {/* Mute Toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            title="الصوت / كتم"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#0B1020] border border-slate-700 text-slate-300 flex items-center justify-center hover:border-slate-500 active:scale-95"
            aria-label="الصوت / كتم"
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-slate-500" />
            ) : (
              <Volume2 className="w-5 h-5 text-cyan-300" />
            )}
          </button>
        </div>
      </div>

      {/* 4-Module Selector Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {MODULES.map((m) => {
          const solved = room.solved[m.index];
          const active = room.activeModule === m.index;
          return (
            <button
              key={m.index}
              type="button"
              disabled={solved}
              onClick={() => selectModule(m.index)}
              className={`min-h-[48px] rounded-xl border text-xs font-bold px-2 flex items-center justify-center gap-1.5 transition-all ${
                solved
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : active
                  ? role === 'infiltrator'
                    ? 'bg-amber-500/20 border-[#F59E0B] text-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.22)]'
                    : 'bg-cyan-500/20 border-[#22D3EE] text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.22)]'
                  : 'bg-[#131B2E] border-slate-700/80 text-slate-400 hover:border-slate-500'
              }`}
            >
              {solved && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{m.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
