import { APP_ORIGIN, DEFAULT_PORT } from '@spidi/shared';

/** The page runs in the Android app (android/): no game server of its own. */
export const isAndroidApp = typeof location !== 'undefined' && location.origin === APP_ORIGIN;

declare global {
  interface Window {
    /** called by the Android app: back button (false = nothing to go back to) and going to the background */
    spidiApp?: { back(): boolean; background(): void };
  }
}

/**
 * WebSocket address of a game server typed in by the player: '192.168.1.20', 'server:8090' or a whole
 * address. Null if it is no address.
 */
export function serverSocket(typed: string): string | null {
  const text = typed.trim();
  const full = /^(https?|wss?):\/\//i.test(text);
  if (!text || (!full && /[/\s@]/.test(text))) return null;
  try {
    const url = new URL(full ? text.replace(/^ws/i, 'http') : `http://${text}`);
    // without a port: the usual one of the game server (a whole address keeps the port of its protocol)
    const host = !full && !url.port && !/:80$/.test(text) ? `${url.hostname}:${DEFAULT_PORT}` : url.host;
    return `${url.protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`;
  } catch {
    return null;
  }
}
