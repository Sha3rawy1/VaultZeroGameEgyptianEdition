import { useCallback, useEffect, useRef, useState } from 'react';
import { Gauge, LockOpen, Zap } from 'lucide-react';
import { evaluateVaultFrame, type VaultPuzzle } from '../../puzzles/vault';
import { patchRoom, patchState } from '../../services/sync';
import type { Role, RoomData } from '../../types/game';

interface VaultOverrideProps {
  roomCode: string;
  room: RoomData;
  role: Role;
  puzzle: VaultPuzzle;
}

export function VaultOverride({
  roomCode,
  room,
  role,
  puzzle,
}: VaultOverrideProps) {
  const isSolved = room.solved[3];
  const charge = room.state.charge;
  const buttonHeld = room.state.buttonHeld;

  const heldRef = useRef(false);
  const [localHeld, setLocalHeld] = useState(false);

  const releaseHold = useCallback(() => {
    if (!heldRef.current) return;
    heldRef.current = false;
    setLocalHeld(false);
    void patchState(roomCode, { buttonHeld: false });
  }, [roomCode]);

  const startHold = () => {
    if (role !== 'infiltrator' || isSolved || room.status !== 'playing') return;
    if (heldRef.current) return;
    heldRef.current = true;
    setLocalHeld(true);
    void patchState(roomCode, { buttonHeld: true });
  };

  // Stuck-button safety on mobile/desktop blur, visibilitychange, and unmount
  useEffect(() => {
    if (role !== 'infiltrator') return;

    const handleBlur = () => releaseHold();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') {
        releaseHold();
      }
    };

    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseHold();
    };
  }, [role, releaseHold]);

  const [frame, setFrame] = useState(() => evaluateVaultFrame(puzzle, 0));
  const [hackerCharge, setHackerCharge] = useState(charge);

  const roomRef = useRef(room);
  roomRef.current = room;
  const localChargeRef = useRef(charge);
  const lastSyncChargeRef = useRef(0);
  const lastStrikeRef = useRef(0);
  const solvingRef = useRef(false);

  useEffect(() => {
    if (Math.abs(charge - localChargeRef.current) > 8 || charge === 0) {
      localChargeRef.current = charge;
      setHackerCharge(charge);
    }
    if (!isSolved) {
      solvingRef.current = false;
    }
  }, [charge, isSolved]);

  useEffect(() => {
    if (role !== 'hacker') return;

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - prevTs) / 1000);
      prevTs = now;
      const elapsedSec = (now - startTs) / 1000;
      const currentFrame = evaluateVaultFrame(puzzle, elapsedSec);
      setFrame(currentFrame);

      const curRoom = roomRef.current;
      if (
        curRoom.status === 'playing' &&
        !curRoom.solved[3] &&
        !solvingRef.current &&
        curRoom.state.buttonHeld
      ) {
        if (currentFrame.inSafeZone) {
          const nextCharge = Math.min(100, localChargeRef.current + dt * 26);
          localChargeRef.current = nextCharge;
          setHackerCharge(nextCharge);

          if (nextCharge >= 100) {
            solvingRef.current = true;
            const nextSolved = [...curRoom.solved] as RoomData['solved'];
            nextSolved[3] = true;
            void patchRoom(roomCode, {
              solved: nextSolved,
              state: { ...curRoom.state, charge: 100, buttonHeld: false },
            });
          } else if (now - lastSyncChargeRef.current >= 80) {
            lastSyncChargeRef.current = now;
            void patchState(roomCode, { charge: Math.round(nextCharge) });
          }
        } else if (now - lastStrikeRef.current >= 850) {
          lastStrikeRef.current = now;
          void patchRoom(roomCode, {
            strikes: curRoom.strikes + 1,
          });
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [role, puzzle, roomCode]);

  const displayedCharge =
    role === 'hacker' ? Math.round(hackerCharge) : Math.round(charge);

  if (role === 'infiltrator') {
    return (
      <div className="flex flex-col gap-5 select-none">
        <div className="flex items-center justify-between bg-[#131B2E] border border-[#F59E0B]/35 rounded-xl p-3.5">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <div>
              <h2 className="text-base font-extrabold text-amber-300">
                فتح الخزنة
              </h2>
              <p className="text-xs text-slate-300">
                دوس بس لما العقل المدبر يقولك أمان، وسيب أول ما يقولك خطر!
              </p>
            </div>
          </div>
        </div>

        {/* Giant Tactile Hold Button */}
        <button
          type="button"
          disabled={isSolved}
          onPointerDown={(e) => {
            e.preventDefault();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore capture failures
            }
            startHold();
          }}
          onPointerUp={releaseHold}
          onPointerCancel={releaseHold}
          onLostPointerCapture={releaseHold}
          onContextMenu={(e) => e.preventDefault()}
          className={`min-h-[176px] w-full rounded-3xl border-4 flex flex-col items-center justify-center gap-3 transition-all touch-none select-none ${
            isSolved
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
              : localHeld
              ? 'bg-[#F59E0B] text-slate-950 border-amber-200 scale-[0.98] shadow-[0_0_40px_rgba(245,158,11,0.55)]'
              : 'bg-[#131B2E] border-[#F59E0B]/60 text-amber-300 hover:border-[#F59E0B] shadow-[0_0_24px_rgba(245,158,11,0.15)]'
          }`}
        >
          <LockOpen className="w-10 h-10" />
          <span className="text-xl font-extrabold">
            {isSolved
              ? 'الخزنة اتفتحت!'
              : localHeld
              ? 'شغال شحن...'
              : 'دوس وخليك دايس!'}
          </span>
          <span className="text-xs font-bold opacity-85">
            {isSolved
              ? 'تم الفتح 100%'
              : localHeld
              ? 'سيب أول ما يقولك خطر'
              : 'اسمع توجيه العقل المدبر'}
          </span>
        </button>

        {/* Charge Bar */}
        <div className="bg-[#131B2E] border border-[#F59E0B]/25 rounded-2xl p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-300">شحن فتح الخزنة</span>
            <span dir="ltr" className="font-mono text-emerald-300">
              {displayedCharge}%
            </span>
          </div>
          <div
            dir="ltr"
            className="h-4 rounded-full bg-slate-800 overflow-hidden border border-slate-700"
          >
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-100"
              style={{ width: `${displayedCharge}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Hacker Oscillating Needle View
  return (
    <div className="flex flex-col gap-5 select-none">
      <div className="flex items-center justify-between bg-[#131B2E] border border-[#22D3EE]/35 rounded-xl p-3.5">
        <div className="flex items-center gap-2.5">
          <Gauge className="w-5 h-5 text-[#22D3EE] shrink-0" />
          <div>
            <h2 className="text-base font-extrabold text-cyan-300">
              فتح الخزنة
            </h2>
            <p className="text-xs text-slate-300">
              قول للمُقتحم يدوس لما المؤشر يدخل المنطقة الخضراء.
            </p>
          </div>
        </div>
        <span
          className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border shrink-0 ${
            buttonHeld
              ? 'bg-amber-500/20 text-amber-300 border-[#F59E0B] animate-pulse'
              : 'bg-slate-800 text-slate-400 border-slate-700'
          }`}
        >
          {buttonHeld ? 'دايس' : 'سايب'}
        </span>
      </div>

      {/* Oscillating Gauge */}
      <div className="bg-[#131B2E] border border-[#22D3EE]/30 rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-slate-400">مؤشر الأمان</span>
          <span
            className={`font-extrabold ${
              frame.inSafeZone ? 'text-emerald-300' : 'text-red-400'
            }`}
          >
            {frame.inSafeZone ? 'جوه الأمان — كمّل!' : 'سيب الزرار بسرعة!'}
          </span>
        </div>

        <div
          dir="ltr"
          className="relative h-14 rounded-xl bg-[#080C18] border border-slate-700 overflow-hidden"
        >
          {/* Emerald Safe Zone */}
          <div
            className="absolute top-0 bottom-0 bg-emerald-500/25 border-x-2 border-emerald-400"
            style={{
              left: `${frame.safeStart}%`,
              width: `${frame.safeEnd - frame.safeStart}%`,
            }}
          />
          {/* Moving Needle */}
          <div
            className={`absolute top-1 bottom-1 w-1.5 -translate-x-1/2 rounded-full transition-colors ${
              frame.inSafeZone
                ? 'bg-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.95)]'
                : 'bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.9)]'
            }`}
            style={{ left: `${frame.needlePos}%` }}
          />
        </div>
      </div>

      {/* Charge Bar */}
      <div className="bg-[#131B2E] border border-slate-700/80 rounded-2xl p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-slate-300">شحن فتح الخزنة</span>
          <span dir="ltr" className="font-mono text-emerald-300">
            {displayedCharge}%
          </span>
        </div>
        <div
          dir="ltr"
          className="h-4 rounded-full bg-slate-800 overflow-hidden border border-slate-700"
        >
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-100"
            style={{ width: `${displayedCharge}%` }}
          />
        </div>
      </div>
    </div>
  );
}
