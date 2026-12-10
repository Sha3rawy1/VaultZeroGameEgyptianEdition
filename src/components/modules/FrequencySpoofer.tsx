import { useEffect, useRef, useState } from 'react';
import { Activity, Radio, ShieldCheck, ShieldX } from 'lucide-react';
import {
  computeMatchPercent,
  sampleWave,
  type FrequencyPuzzle,
} from '../../puzzles/frequency';
import { patchRoom, patchState } from '../../services/sync';
import type { Role, RoomData } from '../../types/game';

interface FrequencySpooferProps {
  roomCode: string;
  room: RoomData;
  role: Role;
  puzzle: FrequencyPuzzle;
}

const SLIDER_LABELS = ['التردد', 'الطور', 'القوة'] as const;

export function FrequencySpoofer({
  roomCode,
  room,
  role,
  puzzle,
}: FrequencySpooferProps) {
  const isSolved = room.solved[2];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [localSliders, setLocalSliders] = useState<[number, number, number]>(
    room.state.sliders
  );
  const lastSyncRef = useRef<number>(0);
  const pendingTimerRef = useRef<number | null>(null);
  const latestSlidersRef = useRef<[number, number, number]>(room.state.sliders);

  useEffect(() => {
    if (role !== 'infiltrator') {
      setLocalSliders(room.state.sliders);
    }
  }, [room.state.sliders, role]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
    };
  }, []);

  const syncSliders = (next: [number, number, number], force = false) => {
    latestSlidersRef.current = next;
    const now = Date.now();
    const elapsed = now - lastSyncRef.current;

    if (force || elapsed >= 60) {
      lastSyncRef.current = now;
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      void patchState(roomCode, { sliders: next });
    } else if (pendingTimerRef.current === null) {
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        lastSyncRef.current = Date.now();
        void patchState(roomCode, { sliders: latestSlidersRef.current });
      }, 60 - elapsed);
    }
  };

  const handleSliderChange = (index: 0 | 1 | 2, value: number) => {
    if (role !== 'infiltrator' || isSolved || room.status !== 'playing') return;
    const next: [number, number, number] = [...localSliders] as [
      number,
      number,
      number,
    ];
    next[index] = value;
    setLocalSliders(next);
    syncSliders(next, false);
  };

  const [lockProgress, setLockProgress] = useState(0);
  const lockStartRef = useRef<number | null>(null);
  const solvingRef = useRef(false);

  const activeSliders =
    role === 'infiltrator' ? localSliders : room.state.sliders;
  const matchPercent = computeMatchPercent(activeSliders, puzzle.target);
  const ruleValid = puzzle.rule.check(activeSliders);
  const isQualifying = matchPercent >= 92 && ruleValid && !isSolved;

  useEffect(() => {
    if (role !== 'hacker' || room.status !== 'playing' || isSolved) {
      lockStartRef.current = null;
      setLockProgress(0);
      return;
    }

    if (!isQualifying) {
      lockStartRef.current = null;
      setLockProgress(0);
      return;
    }

    if (lockStartRef.current === null) {
      lockStartRef.current = performance.now();
    }

    const timer = window.setInterval(() => {
      if (lockStartRef.current === null || solvingRef.current) return;
      const elapsed = performance.now() - lockStartRef.current;
      const pct = Math.min(100, (elapsed / 1500) * 100);
      setLockProgress(pct);
      if (elapsed >= 1500) {
        solvingRef.current = true;
        const nextSolved = [...room.solved] as RoomData['solved'];
        nextSolved[2] = true;
        void patchRoom(roomCode, { solved: nextSolved });
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [isQualifying, role, room.status, room.solved, roomCode, isSolved]);

  useEffect(() => {
    if (!isSolved) {
      solvingRef.current = false;
    }
  }, [isSolved]);

  // Canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, Math.floor(rect.width));
    const height = Math.max(150, Math.floor(rect.height));

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#080C18';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    for (let x = width / 4; x < width; x += width / 4) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    ctx.stroke();

    const drawWave = (
      sliders: [number, number, number],
      color: string,
      dashed: boolean,
      lineWidth: number
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.setLineDash(dashed ? [7, 6] : []);
      ctx.beginPath();
      const steps = 120;
      const midY = height / 2;
      const maxAmp = height * 0.4;

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = t * width;
        const y = midY - sampleWave(sliders, t) * maxAmp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (role === 'hacker') {
      drawWave(puzzle.target, 'rgba(34, 211, 238, 0.75)', true, 2.5);
    }
    drawWave(
      activeSliders,
      isSolved ? '#10B981' : '#F59E0B',
      false,
      role === 'infiltrator' ? 3 : 2.5
    );
  }, [activeSliders, puzzle.target, role, isSolved]);

  if (role === 'infiltrator') {
    return (
      <div className="flex flex-col gap-4 select-none">
        <div className="flex items-center justify-between bg-[#131B2E] border border-[#F59E0B]/35 rounded-xl p-3.5">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <div>
              <h2 className="text-base font-extrabold text-amber-300">
                ظبط الموجة
              </h2>
              <p className="text-xs text-slate-300">
                ظبّط المؤشرات حسب كلام العقل المدبر لحد ما الموجة تثبت.
              </p>
            </div>
          </div>
        </div>

        <div
          dir="ltr"
          className="rounded-2xl overflow-hidden border border-[#F59E0B]/35 bg-[#080C18] p-2"
        >
          <canvas ref={canvasRef} className="w-full h-40 block rounded-lg" />
        </div>

        <div className="flex flex-col gap-3 bg-[#131B2E] border border-[#F59E0B]/25 rounded-2xl p-4">
          {SLIDER_LABELS.map((label, idx) => {
            const i = idx as 0 | 1 | 2;
            return (
              <div key={label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-200">{label}</span>
                  <span dir="ltr" className="font-mono text-amber-300">
                    {localSliders[i]}%
                  </span>
                </div>
                <div dir="ltr">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={localSliders[i]}
                    disabled={isSolved}
                    onChange={(e) =>
                      handleSliderChange(i, Number(e.target.value))
                    }
                    onPointerUp={() => syncSliders(localSliders, true)}
                    className="vault-slider"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Hacker View
  return (
    <div className="flex flex-col gap-4 select-none">
      <div className="flex items-center justify-between bg-[#131B2E] border border-[#22D3EE]/35 rounded-xl p-3.5">
        <div className="flex items-center gap-2.5">
          <Radio className="w-5 h-5 text-[#22D3EE] shrink-0" />
          <div>
            <h2 className="text-base font-extrabold text-cyan-300">
              ظبط الموجة
            </h2>
            <p className="text-xs text-slate-300">
              وصّل التطابق لـ 92% مع الالتزام بالشرط لمدة ثانية ونص.
            </p>
          </div>
        </div>
        <div
          dir="ltr"
          className={`font-mono text-base font-bold px-3 py-1 rounded-lg border shrink-0 ${
            matchPercent >= 92
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/60'
              : 'bg-cyan-500/10 text-cyan-300 border-[#22D3EE]/35'
          }`}
        >
          {matchPercent}%
        </div>
      </div>

      <div
        dir="ltr"
        className="rounded-2xl overflow-hidden border border-[#22D3EE]/35 bg-[#080C18] p-2"
      >
        <canvas ref={canvasRef} className="w-full h-44 block rounded-lg" />
        <div
          dir="rtl"
          className="flex items-center justify-center gap-6 pt-2 pb-1 text-xs font-bold text-slate-300"
        >
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-cyan-400" />
            الموجة المطلوبة
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-amber-400" />
            موجة المُقتحم
          </span>
        </div>
      </div>

      {/* Firewall Rule */}
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
          ruleValid
            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
            : 'bg-red-500/15 border-red-500/50 text-red-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {ruleValid ? (
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <ShieldX className="w-5 h-5 text-red-400 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-bold">
            {puzzle.rule.description}
          </span>
        </div>
        <span className="text-xs font-extrabold shrink-0">
          {ruleValid ? 'تمام' : 'مخالفة!'}
        </span>
      </div>

      {/* Lock-in meter */}
      <div className="bg-[#131B2E] border border-slate-700/80 rounded-xl p-3.5 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-slate-400">تثبيت الإشارة</span>
          <span
            className={
              isSolved
                ? 'text-emerald-300'
                : isQualifying
                ? 'text-cyan-300'
                : 'text-slate-400'
            }
          >
            {isSolved
              ? 'اتقفلت بنجاح!'
              : isQualifying
              ? 'ثبّت إيدك...'
              : 'وصّل 92% والتزم بالشرط'}
          </span>
        </div>
        <div dir="ltr" className="h-3 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-400 transition-all duration-75"
            style={{ width: `${isSolved ? 100 : lockProgress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
