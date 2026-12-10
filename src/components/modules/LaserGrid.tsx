import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  MapPin,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import {
  canMove,
  type BeaconColor,
  type MazePuzzle,
  type MoveDirection,
} from '../../puzzles/maze';
import { sound } from '../../services/sound';
import { patchRoom } from '../../services/sync';
import type { Role, RoomData } from '../../types/game';

interface LaserGridProps {
  roomCode: string;
  room: RoomData;
  role: Role;
  puzzle: MazePuzzle;
}

const BEACON_STYLES: Record<BeaconColor, string> = {
  cyan: 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.85)] border-cyan-200',
  amber: 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.85)] border-amber-200',
  magenta:
    'bg-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.85)] border-fuchsia-200',
};

export function LaserGrid({ roomCode, room, role, puzzle }: LaserGridProps) {
  const pos = room.state.mazePos;
  const isSolved = room.solved[1];
  const [wallFlashPos, setWallFlashPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [visitedTiles, setVisitedTiles] = useState<Set<string>>(
    () => new Set([`${puzzle.start.x},${puzzle.start.y}`])
  );
  const [bumpedWalls, setBumpedWalls] = useState<Set<string>>(() => new Set());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastPingTsRef = useRef<number>(0);

  // Reset local Infiltrator visual aids when a new round seed starts
  useEffect(() => {
    setVisitedTiles(new Set([`${puzzle.start.x},${puzzle.start.y}`]));
    setBumpedWalls(new Set());
  }, [room.seed, puzzle.start.x, puzzle.start.y]);

  // Record every tile the Infiltrator steps on for the breadcrumb trail
  useEffect(() => {
    setVisitedTiles((prev) => {
      const k = `${pos.x},${pos.y}`;
      if (prev.has(k)) return prev;
      const next = new Set(prev);
      next.add(k);
      return next;
    });
  }, [pos.x, pos.y]);

  // Keep Hacker's radar ping animation fresh for 2.4s after a wall hit
  useEffect(() => {
    const pingTs = room.state.mazeWallPing?.ts ?? 0;
    if (pingTs && pingTs !== lastPingTsRef.current) {
      lastPingTsRef.current = pingTs;
      if (role === 'hacker') {
        sound.playPing();
      }
      setNowMs(Date.now());
    }
    if (!pingTs) return;
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);
    return () => window.clearInterval(interval);
  }, [room.state.mazeWallPing?.ts, role]);

  const attemptMove = useCallback(
    async (dir: MoveDirection) => {
      if (role !== 'infiltrator' || isSolved || room.status !== 'playing') return;

      const result = canMove(puzzle, pos, dir);
      if (!result.allowed) {
        setBumpedWalls((prev) => {
          const next = new Set(prev);
          next.add(`${pos.x},${pos.y},${dir}`);
          return next;
        });
        setWallFlashPos({ ...pos });
        window.setTimeout(() => setWallFlashPos(null), 450);
        await patchRoom(roomCode, {
          strikes: room.strikes + 1,
          state: {
            ...room.state,
            mazeWallPing: { x: pos.x, y: pos.y, ts: Date.now() },
          },
        });
        return;
      }

      const next = result.next;
      if (next.x === puzzle.exit.x && next.y === puzzle.exit.y) {
        const nextSolved = [...room.solved] as RoomData['solved'];
        nextSolved[1] = true;
        await patchRoom(roomCode, {
          solved: nextSolved,
          state: { ...room.state, mazePos: next },
        });
      } else {
        sound.playClick();
        await patchRoom(roomCode, {
          state: { ...room.state, mazePos: next },
        });
      }
    },
    [
      role,
      isSolved,
      room.status,
      room.strikes,
      room.solved,
      room.state,
      puzzle,
      pos,
      roomCode,
    ]
  );

  // Keyboard arrow / WASD support for Infiltrator
  useEffect(() => {
    if (role !== 'infiltrator') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        void attemptMove('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        void attemptMove('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        void attemptMove('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        void attemptMove('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [role, attemptMove]);

  const ping = room.state.mazeWallPing;
  const pingActive = Boolean(ping && nowMs - ping.ts < 2400);

  if (role === 'infiltrator') {
    return (
      <div className="flex flex-col gap-4 select-none">
        <div className="flex items-center justify-between bg-[#131B2E] border border-[#F59E0B]/35 rounded-xl p-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <div>
              <h2 className="text-base font-extrabold text-amber-300">
                شبكة الليزر
              </h2>
              <p className="text-xs text-slate-300">
                اتحرك لحد المخرج وخلي العقل المدبر يوجهك
              </p>
            </div>
          </div>
          <span
            dir="ltr"
            className="font-mono text-xs font-bold text-amber-300 bg-amber-500/10 border border-[#F59E0B]/35 px-2.5 py-1 rounded-lg shrink-0"
          >
            ({pos.x + 1}, {pos.y + 1})
          </span>
        </div>

        {/* 5x5 Blind Grid with Start Marker, Visited Trail & Remembered Bumped Walls (explicit LTR) */}
        <div
          dir="ltr"
          className="mx-auto w-full max-w-[330px] aspect-square bg-[#080C18] border border-[#F59E0B]/30 rounded-2xl p-2 grid grid-cols-5 grid-rows-5 gap-1"
        >
          {puzzle.grid.flat().map((cell) => {
            const isPlayer = pos.x === cell.x && pos.y === cell.y;
            const isStart =
              puzzle.start.x === cell.x && puzzle.start.y === cell.y;
            const isVisited = visitedTiles.has(`${cell.x},${cell.y}`);
            const beacon = puzzle.beacons.find(
              (b) => b.x === cell.x && b.y === cell.y
            );
            const isFlashing =
              wallFlashPos?.x === cell.x && wallFlashPos?.y === cell.y;

            const hitTop = bumpedWalls.has(`${cell.x},${cell.y},up`);
            const hitRight = bumpedWalls.has(`${cell.x},${cell.y},right`);
            const hitBottom = bumpedWalls.has(`${cell.x},${cell.y},down`);
            const hitLeft = bumpedWalls.has(`${cell.x},${cell.y},left`);

            return (
              <div
                key={`${cell.x}-${cell.y}`}
                className={`relative rounded-md border flex items-center justify-center transition-colors ${
                  isFlashing
                    ? 'bg-red-500/45 border-red-400'
                    : isStart
                    ? 'bg-amber-500/15 border-slate-800/80'
                    : 'bg-[#131B2E]/70 border-slate-800/80'
                } ${hitTop ? 'border-t-2 border-t-red-500/80' : ''} ${
                  hitRight ? 'border-r-2 border-r-red-500/80' : ''
                } ${hitBottom ? 'border-b-2 border-b-red-500/80' : ''} ${
                  hitLeft ? 'border-l-2 border-l-red-500/80' : ''
                }`}
              >
                {isStart && !isPlayer && (
                  <span className="text-[9px] font-bold text-amber-300/85">
                    البداية
                  </span>
                )}
                {!isPlayer && !beacon && !isStart && isVisited && (
                  <span className="w-2 h-2 rounded-full bg-amber-400/35" />
                )}
                {beacon && (
                  <span
                    className={`w-3.5 h-3.5 rounded-full border ${BEACON_STYLES[beacon.color]}`}
                    title={beacon.label}
                  />
                )}
                {isPlayer && (
                  <span className="absolute w-5 h-5 rounded-full bg-amber-400 border-2 border-white shadow-[0_0_14px_rgba(245,158,11,0.95)]" />
                )}
              </div>
            );
          })}
        </div>

        {/* Mobile D-Pad (explicit LTR so Left/Right never mirror) */}
        <div
          dir="ltr"
          className="grid grid-cols-3 gap-2 w-48 mx-auto touch-none select-none"
        >
          <div />
          <button
            type="button"
            onClick={() => attemptMove('up')}
            onContextMenu={(e) => e.preventDefault()}
            className="min-h-[56px] rounded-xl bg-[#131B2E] border-2 border-[#F59E0B]/45 text-amber-300 flex items-center justify-center active:bg-amber-500/20 active:scale-95"
            aria-label="فوق"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
          <div />
          <button
            type="button"
            onClick={() => attemptMove('left')}
            onContextMenu={(e) => e.preventDefault()}
            className="min-h-[56px] rounded-xl bg-[#131B2E] border-2 border-[#F59E0B]/45 text-amber-300 flex items-center justify-center active:bg-amber-500/20 active:scale-95"
            aria-label="شمال"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => attemptMove('down')}
            onContextMenu={(e) => e.preventDefault()}
            className="min-h-[56px] rounded-xl bg-[#131B2E] border-2 border-[#F59E0B]/45 text-amber-300 flex items-center justify-center active:bg-amber-500/20 active:scale-95"
            aria-label="تحت"
          >
            <ArrowDown className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => attemptMove('right')}
            onContextMenu={(e) => e.preventDefault()}
            className="min-h-[56px] rounded-xl bg-[#131B2E] border-2 border-[#F59E0B]/45 text-amber-300 flex items-center justify-center active:bg-amber-500/20 active:scale-95"
            aria-label="يمين"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  }

  // Hacker Blueprint View (5x5, explicit LTR)
  return (
    <div className="flex flex-col gap-4 select-none">
      <div className="flex items-center justify-between bg-[#131B2E] border border-[#22D3EE]/35 rounded-xl p-3.5">
        <div className="flex items-center gap-2.5">
          <Radar className="w-5 h-5 text-[#22D3EE] shrink-0" />
          <div>
            <h2 className="text-base font-extrabold text-cyan-300">
              شبكة الليزر (5×5)
            </h2>
            <p className="text-xs text-slate-300">
              وجّه المُقتحم بعيد عن الليزر لحد المخرج
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-[#F59E0B]/40">
            البداية
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
            المخرج
          </span>
        </div>
      </div>

      <div
        dir="ltr"
        className="mx-auto w-full max-w-[350px] aspect-square bg-[#080C18] border-2 border-[#22D3EE]/40 rounded-2xl p-2 grid grid-cols-5 grid-rows-5"
      >
        {puzzle.grid.flat().map((cell) => {
          const isStart =
            puzzle.start.x === cell.x && puzzle.start.y === cell.y;
          const isExit = puzzle.exit.x === cell.x && puzzle.exit.y === cell.y;
          const beacon = puzzle.beacons.find(
            (b) => b.x === cell.x && b.y === cell.y
          );
          const isPing =
            pingActive && ping?.x === cell.x && ping?.y === cell.y;

          const borderClasses = [
            cell.walls.top
              ? 'border-t-2 border-t-cyan-400'
              : 'border-t border-t-slate-800/40',
            cell.walls.right
              ? 'border-r-2 border-r-cyan-400'
              : 'border-r border-r-slate-800/40',
            cell.walls.bottom
              ? 'border-b-2 border-b-cyan-400'
              : 'border-b border-b-slate-800/40',
            cell.walls.left
              ? 'border-l-2 border-l-cyan-400'
              : 'border-l border-l-slate-800/40',
          ].join(' ');

          return (
            <div
              key={`${cell.x}-${cell.y}`}
              className={`relative flex items-center justify-center ${borderClasses} ${
                isExit
                  ? 'bg-emerald-500/20'
                  : isStart
                  ? 'bg-amber-500/15'
                  : 'bg-[#10182B]/75'
              }`}
            >
              {isStart && (
                <span className="text-[10px] font-bold text-amber-300">
                  البداية
                </span>
              )}
              {isExit && (
                <span className="text-[10px] font-bold text-emerald-300 flex flex-col items-center leading-none">
                  <MapPin className="w-3.5 h-3.5 mb-0.5" />
                  المخرج
                </span>
              )}
              {beacon && (
                <span
                  className={`w-3.5 h-3.5 rounded-full border ${BEACON_STYLES[beacon.color]}`}
                  title={beacon.label}
                />
              )}
              {isPing && (
                <span className="absolute inset-1 rounded-md bg-red-500/50 border-2 border-red-400 animate-ping" />
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300 font-bold">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> سماوي
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> ذهبي
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-fuchsia-400" /> بنفسجي
        </span>
      </div>
    </div>
  );
}
