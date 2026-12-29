/** Telegram Mini App integration.
 *  - Detects window.Telegram.WebApp when launched inside Telegram.
 *  - The client NEVER sends a trusted user id anywhere; server-side validation of
 *    initData belongs in the Cloudflare Worker (see server/worker.ts).
 *  - The game is fully playable standalone in a normal browser. */
export interface TelegramUser { id: number; firstName: string; username?: string; }

interface TelegramWebAppLike {
  initData?: string;
  initDataUnsafe?: { user?: { id: number; first_name?: string; username?: string } };
  ready?: () => void;
  expand?: () => void;
  HapticFeedback?: { impactOccurred?: (style: string) => void; notificationOccurred?: (type: string) => void };
  themeParams?: Record<string, string>;
}

declare global { interface Window { Telegram?: { WebApp?: TelegramWebAppLike } } }

export function getTelegram(): TelegramWebAppLike | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function initTelegram(): TelegramUser | null {
  const wa = getTelegram();
  if (!wa || !wa.initData) return null; // not launched from Telegram (or empty initData)
  try { wa.ready?.(); wa.expand?.(); } catch { /* non-fatal */ }
  const u = wa.initDataUnsafe?.user;
  if (!u) return null;
  return { id: u.id, firstName: u.first_name ?? 'Commander', username: u.username };
}

export function telegramHaptic(kind: 'light' | 'success' | 'error' = 'light') {
  const wa = getTelegram();
  try {
    if (kind === 'error') wa?.HapticFeedback?.notificationOccurred?.('error');
    else if (kind === 'success') wa?.HapticFeedback?.notificationOccurred?.('success');
    else wa?.HapticFeedback?.impactOccurred?.('light');
  } catch { /* webview may not support it */ }
}

export const isTelegramMiniApp = () => Boolean(getTelegram()?.initData);
