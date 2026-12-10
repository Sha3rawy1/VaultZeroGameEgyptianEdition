import { useEffect, useMemo, useRef, useState } from 'react';
import { EndScreen } from './components/EndScreen';
import { GameHeader } from './components/GameHeader';
import { Lobby } from './components/Lobby';
import { FrequencySpoofer } from './components/modules/FrequencySpoofer';
import { GlyphLock } from './components/modules/GlyphLock';
import { LaserGrid } from './components/modules/LaserGrid';
import { VaultOverride } from './components/modules/VaultOverride';
import { generateHeistPuzzles } from './puzzles';
import { sound } from './services/sound';
import { patchRoom, setPlayerRole, subscribeRoom } from './services/sync';
import {
  RUSH_DURATION_MS,
  RUSH_MAX_STRIKES,
  type ModuleIndex,
  type Role,
  type RoomData,
} from './types/game';

export function App() {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [localRole, setLocalRole] = useState<Role | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [strikeFlash, setStrikeFlash] = useState(false);

  const prevStrikesRef = useRef<number>(0);
  const prevSolvedRef = useRef<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const prevSwapEpochRef = useRef<number>(0);

  // Subscribe to room updates
  useEffect(() => {
    if (!roomCode) {
      setRoom(null);
      return;
    }
    const unsub = subscribeRoom(roomCode, (nextRoom) => {
      setRoom(nextRoom);
    });
    return () => unsub();
  }, [roomCode]);

  // Release role cleanly if closing tab
  useEffect(() => {
    const handleUnload = () => {
      if (roomCode && localRole) {
        void setPlayerRole(roomCode, localRole, false);
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [roomCode, localRole]);

  // Handle automatic role swap on roleSwapEpoch increment
  useEffect(() => {
    if (!room) return;
    const epoch = room.roleSwapEpoch ?? 0;
    if (epoch > prevSwapEpochRef.current) {
      prevSwapEpochRef.current = epoch;
      setLocalRole((prev) =>
        prev === 'infiltrator'
          ? 'hacker'
          : prev === 'hacker'
          ? 'infiltrator'
          : prev
      );
    } else if (epoch < prevSwapEpochRef.current) {
      prevSwapEpochRef.current = epoch;
    }
  }, [room]);

  // Audio/visual feedback on strikes & solved modules + Rush win/loss rules
  useEffect(() => {
    if (!room || !roomCode) return;

    if (room.status !== 'playing') {
      prevStrikesRef.current = room.strikes;
      prevSolvedRef.current = [...room.solved] as RoomData['solved'];
      return;
    }

    if (room.strikes > prevStrikesRef.current) {
      sound.playStrike();
      setStrikeFlash(true);
      const t = window.setTimeout(() => setStrikeFlash(false), 520);
      prevStrikesRef.current = room.strikes;

      if (room.mode === 'rush' && room.strikes >= RUSH_MAX_STRIKES) {
        void patchRoom(roomCode, { status: 'lost', endedAt: Date.now() });
      }
      return () => window.clearTimeout(t);
    }
    prevStrikesRef.current = room.strikes;

    const newlySolvedIdx = room.solved.findIndex(
      (val, i) => val && !prevSolvedRef.current[i]
    );
    prevSolvedRef.current = [...room.solved] as RoomData['solved'];

    if (newlySolvedIdx !== -1) {
      const allDone = room.solved.every(Boolean);
      if (allDone) {
        sound.playVictory();
        void patchRoom(roomCode, { status: 'won', endedAt: Date.now() });
      } else {
        sound.playSuccess();
        const nextUnsolved = room.solved.findIndex((v) => !v);
        if (nextUnsolved !== -1 && room.activeModule === newlySolvedIdx) {
          const advanceTimer = window.setTimeout(() => {
            void patchRoom(roomCode, {
              activeModule: nextUnsolved as ModuleIndex,
            });
          }, 750);
          return () => window.clearTimeout(advanceTimer);
        }
      }
    }
  }, [room, roomCode]);

  // Rush Mode 5:00 countdown timeout check
  useEffect(() => {
    if (!room || !roomCode) return;
    if (room.status !== 'playing' || room.mode !== 'rush' || !room.startedAt) {
      return;
    }

    const interval = window.setInterval(() => {
      if (Date.now() - room.startedAt! >= RUSH_DURATION_MS) {
        sound.playStrike();
        void patchRoom(roomCode, { status: 'lost', endedAt: Date.now() });
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [room, roomCode]);

  const puzzles = useMemo(() => {
    if (!room) return null;
    return generateHeistPuzzles(room.seed);
  }, [room?.seed]);

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const handleEnterRoom = (code: string, host: boolean) => {
    prevSwapEpochRef.current = 0;
    setRoomCode(code);
    setIsHost(host);
    setLocalRole(null);
  };

  const handleLeaveRoom = async () => {
    if (roomCode && localRole) {
      await setPlayerRole(roomCode, localRole, false);
    }
    setRoomCode(null);
    setRoom(null);
    setLocalRole(null);
    setIsHost(false);
  };

  const activeRole: Role = localRole ?? 'infiltrator';

  return (
    <div className="min-h-dvh bg-[#0B1020] text-slate-100 terminal-grid relative overflow-x-hidden">
      <div className="fixed inset-0 scanline-overlay z-40" />

      {strikeFlash && (
        <div className="fixed inset-0 pointer-events-none z-50 border-[6px] border-red-500 bg-red-500/20 animate-strike-flash" />
      )}

      <main className="relative z-10 max-w-2xl mx-auto px-3.5 py-4 sm:py-6 pb-10">
        {!roomCode || !room || room.status === 'lobby' ? (
          <Lobby
            roomCode={roomCode}
            room={room}
            localRole={localRole}
            isHost={isHost}
            muted={muted}
            onToggleMute={handleToggleMute}
            onEnterRoom={handleEnterRoom}
            onRoleChange={setLocalRole}
            onLeaveRoom={handleLeaveRoom}
          />
        ) : room.status === 'won' || room.status === 'lost' ? (
          <EndScreen roomCode={roomCode} room={room} />
        ) : puzzles ? (
          <div className="flex flex-col gap-4">
            <GameHeader
              roomCode={roomCode}
              room={room}
              role={activeRole}
              muted={muted}
              onToggleMute={handleToggleMute}
            />

            {!localRole ? (
              <div className="bg-[#131B2E] border border-[#F59E0B]/40 rounded-2xl p-5 text-center flex flex-col gap-3">
                <p className="text-sm font-bold text-slate-200">
                  العملية شغالة! اختار دورك على الجهاز ده:
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setLocalRole('infiltrator')}
                    className="min-h-[52px] rounded-xl bg-amber-500/20 border border-[#F59E0B] text-amber-200 font-extrabold"
                  >
                    المُقتحم
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocalRole('hacker')}
                    className="min-h-[52px] rounded-xl bg-cyan-500/20 border border-[#22D3EE] text-cyan-200 font-extrabold"
                  >
                    العقل المدبر
                  </button>
                </div>
              </div>
            ) : (
              <section>
                {room.activeModule === 0 && (
                  <GlyphLock
                    roomCode={roomCode}
                    room={room}
                    role={localRole}
                    puzzle={puzzles.glyphs}
                  />
                )}
                {room.activeModule === 1 && (
                  <LaserGrid
                    roomCode={roomCode}
                    room={room}
                    role={localRole}
                    puzzle={puzzles.maze}
                  />
                )}
                {room.activeModule === 2 && (
                  <FrequencySpoofer
                    roomCode={roomCode}
                    room={room}
                    role={localRole}
                    puzzle={puzzles.frequency}
                  />
                )}
                {room.activeModule === 3 && (
                  <VaultOverride
                    roomCode={roomCode}
                    room={room}
                    role={localRole}
                    puzzle={puzzles.vault}
                  />
                )}
              </section>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default App;
