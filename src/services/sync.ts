import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  onValue,
  type Database,
} from 'firebase/database';
import type { Role, RoomData, RoomState } from '../types/game';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as
    | string
    | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

const HAS_FIREBASE = Boolean(
  firebaseConfig.apiKey?.trim() &&
    firebaseConfig.projectId?.trim() &&
    firebaseConfig.databaseURL?.trim()
);

let dbInstance: Database | null = null;

function getDb(): Database {
  if (dbInstance) return dbInstance;
  const app: FirebaseApp =
    getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  dbInstance = getDatabase(app);
  return dbInstance;
}

export function isFirebaseMode(): boolean {
  return HAS_FIREBASE;
}

/** Normalize snapshot data (Firebase RTDB strips empty arrays). */
function normalizeRoom(raw: unknown): RoomData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<RoomData>;
  const rawState = (r.state ?? {}) as Partial<RoomState>;

  const solvedRaw = Array.isArray(r.solved) ? r.solved : [];
  const slidersRaw = Array.isArray(rawState.sliders) ? rawState.sliders : [];

  return {
    seed: typeof r.seed === 'number' ? r.seed : 1,
    mode: r.mode === 'cozy' ? 'cozy' : 'rush',
    status: r.status ?? 'lobby',
    startedAt: r.startedAt ?? null,
    endedAt: r.endedAt ?? null,
    strikes: typeof r.strikes === 'number' ? r.strikes : 0,
    players: {
      infiltrator: Boolean(r.players?.infiltrator),
      hacker: Boolean(r.players?.hacker),
    },
    activeModule: (r.activeModule ?? 0) as RoomData['activeModule'],
    solved: [
      Boolean(solvedRaw[0]),
      Boolean(solvedRaw[1]),
      Boolean(solvedRaw[2]),
      Boolean(solvedRaw[3]),
    ],
    roleSwapEpoch: typeof r.roleSwapEpoch === 'number' ? r.roleSwapEpoch : 0,
    state: {
      symbolClicks: Array.isArray(rawState.symbolClicks)
        ? rawState.symbolClicks.map(Number)
        : [],
      mazePos: {
        x: typeof rawState.mazePos?.x === 'number' ? rawState.mazePos.x : 0,
        y: typeof rawState.mazePos?.y === 'number' ? rawState.mazePos.y : 0,
      },
      mazeWallPing: rawState.mazeWallPing ?? null,
      sliders: [
        typeof slidersRaw[0] === 'number' ? slidersRaw[0] : 50,
        typeof slidersRaw[1] === 'number' ? slidersRaw[1] : 50,
        typeof slidersRaw[2] === 'number' ? slidersRaw[2] : 50,
      ],
      buttonHeld: Boolean(rawState.buttonHeld),
      charge: typeof rawState.charge === 'number' ? rawState.charge : 0,
    },
  };
}

// ============================================================================
// Local BroadcastChannel + localStorage Fallback
// ============================================================================

const STORAGE_PREFIX = 'vault_zero_room_';
const CHANNEL_NAME = 'vault_zero_sync';

type LocalListener = (room: RoomData | null) => void;
const localListeners = new Map<string, Set<LocalListener>>();

let broadcastChannel: BroadcastChannel | null = null;
let storageListenerAttached = false;

function notifyLocal(code: string, room: RoomData | null) {
  const listeners = localListeners.get(code);
  if (!listeners) return;
  for (const cb of listeners) {
    cb(room);
  }
}

function ensureLocalTransport() {
  if (typeof window === 'undefined') return;

  if (!broadcastChannel && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    broadcastChannel.onmessage = (event: MessageEvent) => {
      const msg = event.data as
        | { type: 'update'; code: string; room: RoomData | null }
        | undefined;
      if (msg?.type === 'update' && msg.code) {
        notifyLocal(msg.code, normalizeRoom(msg.room));
      }
    };
  }

  if (!storageListenerAttached) {
    storageListenerAttached = true;
    window.addEventListener('storage', (e) => {
      if (!e.key || !e.key.startsWith(STORAGE_PREFIX)) return;
      const code = e.key.slice(STORAGE_PREFIX.length);
      if (!e.newValue) {
        notifyLocal(code, null);
        return;
      }
      try {
        notifyLocal(code, normalizeRoom(JSON.parse(e.newValue)));
      } catch {
        // Ignore malformed localStorage payload
      }
    });
  }
}

function readLocalRoom(code: string): RoomData | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + code);
    if (!raw) return null;
    return normalizeRoom(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalRoom(code: string, room: RoomData) {
  ensureLocalTransport();
  const normalized = normalizeRoom(room) ?? room;
  try {
    localStorage.setItem(STORAGE_PREFIX + code, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  broadcastChannel?.postMessage({ type: 'update', code, room: normalized });
  notifyLocal(code, normalized);
}

// ============================================================================
// Public Unified API
// ============================================================================

export async function createRoom(code: string, initial: RoomData): Promise<void> {
  const roomCode = code.toUpperCase();
  if (HAS_FIREBASE) {
    await set(ref(getDb(), `rooms/${roomCode}`), initial);
    return;
  }
  writeLocalRoom(roomCode, initial);
}

export async function getRoom(code: string): Promise<RoomData | null> {
  const roomCode = code.toUpperCase();
  if (HAS_FIREBASE) {
    const snap = await get(ref(getDb(), `rooms/${roomCode}`));
    return snap.exists() ? normalizeRoom(snap.val()) : null;
  }
  return readLocalRoom(roomCode);
}

export function subscribeRoom(
  code: string,
  cb: (room: RoomData | null) => void
): () => void {
  const roomCode = code.toUpperCase();
  if (HAS_FIREBASE) {
    const roomRef = ref(getDb(), `rooms/${roomCode}`);
    const unsub = onValue(roomRef, (snap) => {
      cb(snap.exists() ? normalizeRoom(snap.val()) : null);
    });
    return () => unsub();
  }

  ensureLocalTransport();
  let setForCode = localListeners.get(roomCode);
  if (!setForCode) {
    setForCode = new Set();
    localListeners.set(roomCode, setForCode);
  }
  setForCode.add(cb);
  cb(readLocalRoom(roomCode));

  return () => {
    setForCode?.delete(cb);
    if (setForCode && setForCode.size === 0) {
      localListeners.delete(roomCode);
    }
  };
}

export async function patchRoom(
  code: string,
  partial: Partial<RoomData>
): Promise<void> {
  const roomCode = code.toUpperCase();
  if (HAS_FIREBASE) {
    await update(ref(getDb(), `rooms/${roomCode}`), partial);
    return;
  }
  const current = readLocalRoom(roomCode);
  if (!current) return;
  writeLocalRoom(roomCode, { ...current, ...partial });
}

export async function patchState(
  code: string,
  partial: Partial<RoomState>
): Promise<void> {
  const roomCode = code.toUpperCase();
  if (HAS_FIREBASE) {
    await update(ref(getDb(), `rooms/${roomCode}/state`), partial);
    return;
  }
  const current = readLocalRoom(roomCode);
  if (!current) return;
  writeLocalRoom(roomCode, {
    ...current,
    state: { ...current.state, ...partial },
  });
}

export async function setPlayerRole(
  code: string,
  role: Role,
  claimed: boolean
): Promise<void> {
  const roomCode = code.toUpperCase();
  if (HAS_FIREBASE) {
    await update(ref(getDb(), `rooms/${roomCode}/players`), { [role]: claimed });
    return;
  }
  const current = readLocalRoom(roomCode);
  if (!current) return;
  writeLocalRoom(roomCode, {
    ...current,
    players: { ...current.players, [role]: claimed },
  });
}
