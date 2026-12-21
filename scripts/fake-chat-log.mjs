#!/usr/bin/env node
// Append Entropia Universe chat lines to a file, one at a time, to try the
// chat tracker in the browser without the game.
//
// Usage: node scripts/fake-chat-log.mjs [scenario] [interval-ms] [file]
// Example: node scripts/fake-chat-log.mjs same-resource 500
// The file defaults to apps/client/chat-log/chat.log, ignored by git.
// To test a reload, run extract-only, reload the page, then run deplete-only.
//
// The lines match the mining integration tests
// (apps/client/src/modules/miningClaims/miningClaimsFromChatLog.spec.tsx).

import { appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const defaultFile = fileURLToPath(
  new URL('../apps/client/chat-log/chat.log', import.meta.url),
);

const claim = (resource) => `You have claimed a resource! (${resource})`;
const item = (resource, quantity, tt) =>
  `You received [${resource}] x (${quantity}) Value: ${tt} PED`;
const oreDeed = item('Mineral Resource Deed', 1, '0');
const enmatterDeed = item('Energy Matter Resource Deed', 1, '0');
const iron = 'Iron Stone';
const oil = 'Crude Oil';
const depleted = 'This resource is depleted';

const scenarios = {
  'one-claim': [
    oreDeed,
    claim(iron),
    item(iron, 2, '0.26'),
    item(iron, 3, '0.39'),
    depleted,
  ],
  'two-claims': [
    oreDeed,
    claim(iron),
    enmatterDeed,
    claim(oil),
    item(iron, 2, '0.26'),
    item(oil, 4, '0.04'),
    item(iron, 1, '0.13'),
    depleted,
    item(oil, 1, '0.01'),
    depleted,
  ],
  'same-resource': [
    oreDeed,
    claim(iron),
    oreDeed,
    claim(iron),
    item(iron, 5, '0.65'),
    depleted,
    item(iron, 4, '0.52'),
    depleted,
  ],
  'grouped-deeds': [
    oreDeed,
    enmatterDeed,
    claim(iron),
    claim(oil),
    item(iron, 2, '0.26'),
    depleted,
    item(oil, 4, '0.04'),
    depleted,
  ],
  'no-deed': [claim(iron), item(iron, 2, '0.26'), depleted],
  'deed-after': [claim(iron), oreDeed, item(iron, 2, '0.26'), depleted],
  'item-between': [
    oreDeed,
    item('Shrapnel', 10, '0.001'),
    claim(iron),
    item(iron, 2, '0.26'),
    depleted,
  ],
  'extract-only': [oreDeed, claim(iron), item(iron, 2, '0.26')],
  'deplete-only': [depleted],
};

const [scenario = 'two-claims', interval = '1000', file = defaultFile] =
  process.argv.slice(2);
const lines = scenarios[scenario];
const delay = Number(interval);

if (!lines || !Number.isFinite(delay) || delay < 0) {
  console.error(
    `Usage: node scripts/fake-chat-log.mjs [${Object.keys(scenarios).join('|')}] [interval-ms] [file]`,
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
