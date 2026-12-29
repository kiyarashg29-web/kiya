#!/usr/bin/env node
/**
 * MULTIVERSE WAR — Telegram bot (zero dependencies, Node >= 18).
 *
 * Usage:
 *   TELEGRAM_BOT_TOKEN=... GAME_URL=https://your-game.example.com/ node bot/telegram-bot.mjs
 *
 * - /start  -> welcome + PLAY GAME button that opens the Mini App (web_app)
 * - /play   -> same button
 * - /help   -> quick-start briefing
 *
 * The token is read ONLY from the environment. Never hard-code it here.
 * Long-polling is used so no public webhook/server is required for the bot.
 */
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const GAME_URL = process.env.GAME_URL || process.env.VITE_PUBLIC_GAME_URL || 'https://your-deployment.example.com/';
const API = `https://api.telegram.org/bot${TOKEN}`;

if (!TOKEN) {
  console.error('ERROR: TELEGRAM_BOT_TOKEN is not set.\n' +
    'Create a bot with @BotFather, then run:\n' +
    '  TELEGRAM_BOT_TOKEN=<token-from-BotFather> GAME_URL=https://<your-game-url>/ node bot/telegram-bot.mjs');
  process.exit(1);
}

async function api(method, payload = {}) {
  const res = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) console.error('Telegram API error', method, data);
  return data;
}

const playKeyboard = (text = '🎮 PLAY GAME') => ({
  inline_keyboard: [[{ text, web_app: { url: GAME_URL } }]],
});

const WELCOME =
  '🌌 Welcome to MULTIVERSE WAR, Commander!\n\n' +
  'Build an interdimensional empire from a single core: raise reactors and vaults, recruit legendary heroes, open portals to six realms, launch fleets and claim artifacts of fallen worlds.\n\n' +
  'Press PLAY GAME to enter your empire. ⚔️';

async function handleMessage(msg) {
  const chatId = msg.chat?.id;
  const text = (msg.text || '').trim();
  if (!chatId || !text.startsWith('/')) return;
  const [command] = text.split(/\s+/);
  if (command === '/start' || command === '/play') {
    await api('sendMessage', { chat_id: chatId, text: WELCOME, reply_markup: playKeyboard() });
  } else if (command === '/help') {
    await api('sendMessage', {
      chat_id: chatId,
      text: '📖 Quick start:\n1) Build ⚡ Reactors, ▲ Extractors, ◆ Crystal Collectors.\n2) Summon heroes and fill your 3-hero team.\n3) Build the 🌀 Portal to unlock Rimefall.\n4) Clear realm nodes, beat bosses, colonize planets.\n\nCommands: /start /play /help',
      reply_markup: playKeyboard('🎮 PLAY GAME'),
    });
  }
}

async function main() {
  console.log('Multiverse War bot polling… (Ctrl+C to stop)  GAME_URL =', GAME_URL);
  let offset = 0;
  for (;;) {
    try {
      const data = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      for (const update of data.result ?? []) {
        offset = Math.max(offset, update.update_id + 1);
        if (update.message) await handleMessage(update.message);
      }
    } catch (err) {
      console.error('Polling error, retrying in 3s…', err?.message ?? err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main();
