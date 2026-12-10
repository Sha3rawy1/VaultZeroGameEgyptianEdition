import { ArrowLeftRight, CheckCircle2, Home, ShieldAlert } from 'lucide-react';
import { createInitialRoomState } from '../puzzles';
import { sound } from '../services/sound';
import { patchRoom } from '../services/sync';
import type { RoomData } from '../types/game';
import { generateSeed } from '../utils/prng';

interface EndScreenProps {
  roomCode: string;
  room: RoomData;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EndScreen({ roomCode, room }: EndScreenProps) {
  const won = room.status === 'won';
  const durationMs =
    room.startedAt && room.endedAt
      ? Math.max(0, room.endedAt - room.startedAt)
      : 0;

  const handleSwapAndReplay = async () => {
    sound.playClick();
    const nextSeed = generateSeed();
    await patchRoom(roomCode, {
      seed: nextSeed,
      status: 'playing',
      startedAt: Date.now(),
      endedAt: null,
      strikes: 0,
      activeModule: 0,
      solved: [false, false, false, false],
      roleSwapEpoch: (room.roleSwapEpoch ?? 0) + 1,
      state: createInitialRoomState(nextSeed),
    });
  };

  const handleReturnLobby = async () => {
    sound.playClick();
    await patchRoom(roomCode, {
      status: 'lobby',
      startedAt: null,
      endedAt: null,
    });
  };

  return (
    <div className="max-w-md mx-auto w-full pt-6 flex flex-col gap-5 select-none">
      <div
        className={`rounded-3xl border-2 p-6 text-center flex flex-col items-center gap-3 ${
          won
            ? 'bg-emerald-500/10 border-emerald-400/70 shadow-[0_0_36px_rgba(16,185,129,0.2)]'
            : 'bg-red-500/10 border-red-500/70 shadow-[0_0_36px_rgba(239,68,68,0.2)]'
        }`}
      >
        {won ? (
          <CheckCircle2 className="w-14 h-14 text-emerald-400" />
        ) : (
          <ShieldAlert className="w-14 h-14 text-red-400" />
        )}

        <h1
          className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            won ? 'text-emerald-300' : 'text-red-300'
          }`}
        >
          {won
            ? 'العملية نجحت! الخزنة اتفتحت'
            : 'الإنذار ضرب! اخلع بسرعة'}
        </h1>
        <p className="text-sm text-slate-300">
          {won
            ? 'شغل عالي! قدرتوا تفكوا كل أنظمة الأمان وتخرجوا بالخزنة.'
            : 'أجهزة الإنذار قفلت المكان قبل ما تكملوا المهمة.'}
        </p>

        <div className="grid grid-cols-3 gap-2 w-full mt-2">
          <div className="bg-[#0B1020] border border-slate-700/80 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">الوقت</div>
            <div
              dir="ltr"
              className="font-mono text-base font-bold text-white mt-0.5"
            >
              {formatDuration(durationMs)}
            </div>
          </div>
          <div className="bg-[#0B1020] border border-slate-700/80 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">الغلطات</div>
            <div
              dir="ltr"
              className="font-mono text-base font-bold text-red-300 mt-0.5"
            >
              {room.strikes}
            </div>
          </div>
          <div className="bg-[#0B1020] border border-slate-700/80 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">النظام</div>
            <div className="text-sm font-bold text-cyan-300 mt-1">
              {room.mode === 'rush' ? 'أكشن' : 'روقان'}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleSwapAndReplay}
          className="min-h-[56px] w-full rounded-2xl bg-[#22D3EE] hover:bg-cyan-300 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 active:scale-[0.98]"
        >
          <ArrowLeftRight className="w-5 h-5" />
          بدّلوا الأدوار والعبوا تاني
        </button>

        <button
          type="button"
          onClick={handleReturnLobby}
          className="min-h-[52px] w-full rounded-2xl bg-[#131B2E] border border-[#F59E0B]/30 hover:border-[#F59E0B]/70 text-slate-100 font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
        >
          <Home className="w-4 h-4" />
          ارجع للبداية
        </button>
      </div>
    </div>
  );
}
