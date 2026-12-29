import { io, type Socket } from 'socket.io-client';

const SESSION_KEY = 'bm_session_token';
const NAME_KEY = 'bm_player_name';
const LAST_ROOM_KEY = 'bm_last_room';

export function getSessionToken(): string {
  let token = localStorage.getItem(SESSION_KEY);
  if (!token) {
    token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(SESSION_KEY, token);
  }
  return token;
}

export function getSavedPlayerName(): string {
  return localStorage.getItem(NAME_KEY) ?? '';
}

export function savePlayerName(name: string): void {
  localStorage.setItem(NAME_KEY, name.trim());
}

export function getLastRoomCode(): string | null {
  return localStorage.getItem(LAST_ROOM_KEY);
}

export function saveLastRoomCode(code: string | null): void {
  if (code) {
    localStorage.setItem(LAST_ROOM_KEY, code);
  } else {
    localStorage.removeItem(LAST_ROOM_KEY);
  }
}

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      autoConnect: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
    });
  }
  return socketInstance;
}
