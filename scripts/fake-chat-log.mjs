#!/usr/bin/env node
// Append Entropia Universe chat lines to a file, one at a time, to try the
// chat tracker in the browser without the game.
//
// Usage: node scripts/fake-chat-log.mjs <file> [one-claim|two-claims|grouped-deeds] [interval-ms]
// Example: node scripts/fake-chat-log.mjs /tmp/chat.log two-claims 500
//
// The lines match the mining integration tests
// (apps/client/src/pages/miningPage/claims/miningClaimsFromChatLog.spec.tsx).

import { appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const oreDeed = 'You received Mineral Resource Deed x (1) Value:';
const enmatterDeed = 'You received Energy Matter Resource Deed x (1) Value:';
const claim = (resource) => `You have claimed a resource! (${resource})`;
const item = (resource, quantity, tt) =>
  `You received ${resource} x (${quantity}) Value: ${tt} PED`;
const depleted = 'This resource is depleted';

const scenarios = {
  'one-claim': [
    oreDeed,
    claim('Iron Stone'),
    item('Iron Stone', 2, '0.10'),
    item('Iron Stone', 3, '0.20'),
    depleted,
  ],
  'two-claims': [
    oreDeed,
    claim('Iron Stone'),
    enmatterDeed,
    claim('Oil'),
    item('Iron Stone', 2, '0.10'),
    item('Oil', 4, '0.40'),
    item('Iron Stone', 1, '0.05'),
    depleted,
    item('Oil', 1, '0.10'),
    depleted,
  ],
  'grouped-deeds': [
    item('[Mineral Resource Deed]', 1, '0'),
    item('[Energy Matter Resource Deed]', 1, '0'),
    claim('Iron Stone'),
    claim('Crude Oil'),
    item('[Iron Stone]', 2, '0.26'),
    depleted,
    item('[Crude Oil]', 4, '0.04'),
    depleted,
  ],
};

const [file, scenario = 'two-claims', interval = '1000'] = process.argv.slice(2);
const lines = scenarios[scenario];
const delay = Number(interval);

if (!file || !lines || !Number.isFinite(delay) || delay < 0) {
  console.error(
    `Usage: node scripts/fake-chat-log.mjs <file> [${Object.keys(scenarios).join('|')}] [interval-ms]`,
  );
  process.exit(1);
}

/** Format a line the way the game writes it: `YYYY-MM-DD HH:MM:SS [System] [] message`. */
function systemLine(message) {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return `${stamp} [System] [] ${message}`;
}

for (const [index, message] of lines.entries()) {
  if (index > 0) await sleep(delay);
  const entry = systemLine(message);
  appendFileSync(file, `${entry}\n`);
  console.log(entry);
}
console.log(`Done: ${lines.length} lines appended to ${file}.`);
