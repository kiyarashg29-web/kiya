/**
 * Optional cloud sync (V14). Only active when BOTH:
 *  - the build sets VITE_API_BASE_URL to the deployed Worker origin, and
 *  - the game is running inside Telegram with a valid WebApp initData.
 * Otherwise this is a silent no-op and the game stays in honest local mode.
 * The initData string is sent as an Authorization credential to the Worker,
 * which verifies it server-side; the client never sends a trusted user id.
 */
import type { GameState } from './types';
import { empirePower } from './engine';

const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
let lastPushAt = 0;
let warned = false;

export function cloudSyncEnabled(): boolean {
  return base.length > 0;
}

export async function pushCloudSave(state: GameState): Promise<boolean> {
  if (!base) return false;
  const now = Date.now();
  if (now - lastPushAt < 60_000) return false; // throttle: at most one push/minute
  const wa = (typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined) as { initData?: string } | undefined;
  const initData = wa?.initData;
  if (!initData) return false; // standalone browser: local mode by design
  lastPushAt = now;
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `tma ${initData}` },
      body: JSON.stringify({ save: state, power: empirePower(state) }),
    });
    if (!res.ok && !warned) {
      warned = true;
      console.info('[cloud] save sync skipped (server responded', res.status, ') — local save remains authoritative on this device.');
    }
    return res.ok;
  } catch {
    return false; // offline/serverless: local save is unaffected
  }
}
