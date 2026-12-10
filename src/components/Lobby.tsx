import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Hand,
  LogOut,
  Play,
  Shield,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { createInitialRoomState } from '../puzzles';
import { sound } from '../services/sound';
import {
  createRoom,
  getRoom,
  isFirebaseMode,
  patchRoom,
  setPlayerRole,
} from '../services/sync';
import type { GameMode, Role, RoomData } from '../types/game';
import { generateRoomCode, generateSeed } from '../utils/prng';

interface LobbyProps {
  roomCode: string | null;
  room: RoomData | null;
  localRole: Role | null;
  isHost: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onEnterRoom: (code: string, host: boolean) => void;
  onRoleChange: (role: Role | null) => void;
  onLeaveRoom: () => void;
}

export function Lobby({
  roomCode,
  room,
  localRole,
  isHost,
  muted,
  onToggleMute,
  onEnterRoom,
  onRoleChange,
  onLeaveRoom,
}: LobbyProps) {
  const [joinInput, setJoinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    setError(null);
    setBusy(true);
    try {
      sound.playClick();
      const code = generateRoomCode();
      const seed = generateSeed();
      const initial: RoomData = {
        seed,
        mode: 'rush',
        status: 'lobby',
        startedAt: null,
        endedAt: null,
        strikes: 0,
        players: { infiltrator: false, hacker: false },
        activeModule: 0,
        solved: [false, false, false, false],
        roleSwapEpoch: 0,
        state: createInitialRoomState(seed),
      };
      await createRoom(code, initial);
      onEnterRoom(code, true);
    } catch {
      setError('حصل مشكلة في إنشاء الأوضة. اتأكد من الاتصال.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinInput.trim().toUpperCase();
    if (cleaned.length !== 4) {
      setError('اكتب كود مكون من 4 حروف أو أرقام.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      sound.playClick();
      const existing = await getRoom(cleaned);
      if (!existing) {
        setError(`مفيش أوضة بالكود "${cleaned}".`);
        return;
      }
      onEnterRoom(cleaned, false);
    } catch {
      setError('حصل مشكلة أثناء الدخول للأوضة.');
    } finally {
      setBusy(false);
    }
  };

  const claimRole = async (targetRole: Role) => {
    if (!roomCode || !room) return;
    sound.playClick();

    if (localRole === targetRole) {
      onRoleChange(null);
      await setPlayerRole(roomCode, targetRole, false);
      return;
    }

    if (room.players[targetRole]) return;

    const previousRole = localRole;
    onRoleChange(targetRole);
    if (previousRole) {
      await setPlayerRole(roomCode, previousRole, false);
    }
    await setPlayerRole(roomCode, targetRole, true);
  };

  const setMode = async (mode: GameMode) => {
    if (!roomCode || !isHost) return;
    sound.playClick();
    await patchRoom(roomCode, { mode });
  };

  const startHeist = async () => {
    if (!roomCode || !room) return;
    if (!room.players.infiltrator || !room.players.hacker) return;
    sound.playSuccess();
    const seed = generateSeed();
    await patchRoom(roomCode, {
      seed,
      status: 'playing',
      startedAt: Date.now(),
      endedAt: null,
      strikes: 0,
      activeModule: 0,
      solved: [false, false, false, false],
      state: createInitialRoomState(seed),
    });
  };

  const copyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  // Landing screen
  if (!roomCode || !room) {
    return (
      <div className="max-w-md mx-auto w-full flex flex-col gap-6 pt-4 select-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-[#F59E0B]/40 mb-3">
              <Shield className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{isFirebaseMode() ? 'أونلاين' : 'محلي'}</span>
              <span className="text-slate-500">•</span>
              <span dir="ltr" className="font-mono text-cyan-300">
                خزنة القاهرة // 00
              </span>
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white">
              عملية <span className="text-[#F59E0B]">الخزنة</span>
            </h1>
            <p className="text-sm text-slate-300 mt-1.5">
              لعبة سرقة تعاونية للاعبين: واحد جوه الخزنة والتاني بيوجهه من بره.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            title="الصوت / كتم"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#131B2E] border border-[#F59E0B]/30 text-slate-300 flex items-center justify-center shrink-0"
            aria-label="الصوت / كتم"
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-slate-500" />
            ) : (
              <Volume2 className="w-5 h-5 text-cyan-300" />
            )}
          </button>
        </div>

        <div className="bg-[#131B2E] border border-[#F59E0B]/30 rounded-2xl p-5 flex flex-col gap-4 shadow-[0_0_28px_rgba(245,158,11,0.08)]">
          <button
            type="button"
            disabled={busy}
            onClick={handleCreate}
            className="min-h-[56px] w-full rounded-xl bg-[#22D3EE] hover:bg-cyan-300 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            <Play className="w-5 h-5 fill-current" />
            اعمل أوضة جديدة
          </button>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-700/70" />
            أو ادخل أوضة بكود
            <span className="h-px flex-1 bg-slate-700/70" />
          </div>

          <form onSubmit={handleJoin} className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              maxLength={4}
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
              placeholder="اكتب الكود هنا"
              className="flex-1 min-h-[52px] rounded-xl bg-[#0B1020] border border-slate-700 focus:border-[#F59E0B] outline-none px-4 font-mono text-base font-bold uppercase text-center text-white placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[52px] px-6 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 font-extrabold active:scale-95 disabled:opacity-50"
            >
              دخول
            </button>
          </form>

          {error && (
            <p className="text-xs font-bold text-red-300 bg-red-500/10 border border-red-500/35 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {!isFirebaseMode() && (
          <p className="text-xs text-slate-400 text-center">
            الوضع المحلي شغال تلقائي — افتح تاب تانية على نفس الرابط والعبوا سوا
            على طول.
          </p>
        )}
      </div>
    );
  }

  // Room Lobby Waiting Screen
  const bothReady = room.players.infiltrator && room.players.hacker;

  return (
    <div className="max-w-lg mx-auto w-full flex flex-col gap-5 pt-2 select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs text-slate-400">كود الأوضة</span>
          <div className="flex items-center gap-2 mt-0.5">
            <button
              type="button"
              dir="ltr"
              onClick={copyCode}
              className="min-h-[48px] px-4 rounded-xl bg-[#131B2E] border border-[#F59E0B]/45 font-mono text-2xl font-bold tracking-[0.25em] text-cyan-300 flex items-center gap-2.5 active:scale-95"
            >
              {roomCode}
              {copied ? (
                <Check className="w-5 h-5 text-emerald-400" />
              ) : (
                <Copy className="w-5 h-5 text-slate-400" />
              )}
            </button>
            {copied && (
              <span className="text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 rounded-lg">
                الكود اتنسخ!
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            title="الصوت / كتم"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#131B2E] border border-slate-700 text-slate-300 flex items-center justify-center"
            aria-label="الصوت / كتم"
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-slate-500" />
            ) : (
              <Volume2 className="w-5 h-5 text-cyan-300" />
            )}
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="min-h-[48px] px-3.5 rounded-xl bg-[#131B2E] border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:border-red-400/50"
          >
            <LogOut className="w-4 h-4" />
            خروج
          </button>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="bg-[#131B2E] border border-[#F59E0B]/25 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-300">نظام اللعب</span>
          {!isHost && (
            <span className="text-[11px] text-slate-400">
              المضيف بس يقدر يغيّر النظام
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => setMode('rush')}
            className={`min-h-[68px] rounded-xl border p-3 text-right transition-all ${
              room.mode === 'rush'
                ? 'bg-red-500/15 border-red-400 text-white'
                : 'bg-[#0B1020] border-slate-700 text-slate-400'
            } ${!isHost ? 'cursor-default' : 'active:scale-98'}`}
          >
            <div className="flex items-center gap-1.5 font-bold text-sm">
              <Timer className="w-4 h-4 text-red-400 shrink-0" />
              على السريع (أكشن)
            </div>
            <p className="text-[11px] text-slate-300 mt-1">
              5 دقايق • 3 غلطات بس
            </p>
          </button>

          <button
            type="button"
            disabled={!isHost}
            onClick={() => setMode('cozy')}
            className={`min-h-[68px] rounded-xl border p-3 text-right transition-all ${
              room.mode === 'cozy'
                ? 'bg-emerald-500/15 border-emerald-400 text-white'
                : 'bg-[#0B1020] border-slate-700 text-slate-400'
            } ${!isHost ? 'cursor-default' : 'active:scale-98'}`}
          >
            <div className="flex items-center gap-1.5 font-bold text-sm">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              على الهادي (روقان)
            </div>
            <p className="text-[11px] text-slate-300 mt-1">
              من غير وقت • العبوا براحتكم
            </p>
          </button>
        </div>
      </div>

      {/* Role Selection */}
      <div className="bg-[#131B2E] border border-[#F59E0B]/25 rounded-2xl p-4 flex flex-col gap-3">
        <span className="text-xs font-bold text-slate-300">اختار دورك</span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Infiltrator */}
          <button
            type="button"
            disabled={room.players.infiltrator && localRole !== 'infiltrator'}
            onClick={() => claimRole('infiltrator')}
            className={`min-h-[118px] rounded-2xl border-2 p-4 text-right flex flex-col justify-between transition-all ${
              localRole === 'infiltrator'
                ? 'bg-amber-500/15 border-[#F59E0B] shadow-[0_0_20px_rgba(245,158,11,0.22)]'
                : room.players.infiltrator
                ? 'bg-[#0B1020]/60 border-slate-800 opacity-60 cursor-not-allowed'
                : 'bg-[#0B1020] border-slate-700 hover:border-[#F59E0B]/60'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <Hand className="w-6 h-6 text-[#F59E0B]" />
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  localRole === 'infiltrator'
                    ? 'bg-[#F59E0B] text-slate-950'
                    : room.players.infiltrator
                    ? 'bg-slate-700 text-slate-300'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {localRole === 'infiltrator'
                  ? 'أنت'
                  : room.players.infiltrator
                  ? 'محجوز'
                  : 'متاح'}
              </span>
            </div>
            <div>
              <div className="font-extrabold text-amber-300 text-base">
                المُقتحم
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                جوه الخزنة — إيدك في الشغل
              </p>
            </div>
          </button>

          {/* Hacker */}
          <button
            type="button"
            disabled={room.players.hacker && localRole !== 'hacker'}
            onClick={() => claimRole('hacker')}
            className={`min-h-[118px] rounded-2xl border-2 p-4 text-right flex flex-col justify-between transition-all ${
              localRole === 'hacker'
                ? 'bg-cyan-500/15 border-[#22D3EE] shadow-[0_0_20px_rgba(34,211,238,0.22)]'
                : room.players.hacker
                ? 'bg-[#0B1020]/60 border-slate-800 opacity-60 cursor-not-allowed'
                : 'bg-[#0B1020] border-slate-700 hover:border-[#22D3EE]/60'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <Eye className="w-6 h-6 text-[#22D3EE]" />
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  localRole === 'hacker'
                    ? 'bg-[#22D3EE] text-slate-950'
                    : room.players.hacker
                    ? 'bg-slate-700 text-slate-300'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {localRole === 'hacker'
                  ? 'أنت'
                  : room.players.hacker
                  ? 'محجوز'
                  : 'متاح'}
              </span>
            </div>
            <div>
              <div className="font-extrabold text-cyan-300 text-base">
                العقل المدبر
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                على الشاشة — عينك على الخريطة
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Start Button */}
      <button
        type="button"
        disabled={!bothReady || !localRole}
        onClick={startHeist}
        className="min-h-[58px] w-full rounded-2xl bg-[#10B981] hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
      >
        <Play className="w-5 h-5 fill-current" />
        {bothReady
          ? 'يلا نبدأ العملية!'
          : 'مستنيين اللاعبين يختاروا أدوارهم'}
      </button>
    </div>
  );
}
