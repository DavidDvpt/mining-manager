import type { GlobalEvent } from './chat-event.types.ts';
import { parseChatLinePrefix } from './chat-line-prefix.ts';

/** Recognize mining deposit announcements and preserve other Globals messages. */
export function parseGlobal(line: string): readonly GlobalEvent[] {
  const { timestamp, channel, message } = parseChatLinePrefix(line);
  const mining = message.match(/^(.+?) has found a deposit \(([^()]+)\) with a value of (\d+(?:\.\d+)?) PED\b/);
  if (!mining && (channel !== 'Globals' || !message)) return [];
  const announcement = message.match(/^(.+?) (?:killed a creature|crafted an item) \(([^()]+)\) with a value of (\d+(?:\.\d+)?) PED\b/);
  const details = mining ?? announcement;
  const distinction = /\bAll Time High\b|\bATH\b/i.test(message) ? 'ath' :
    /\bHall of Fame\b|\bHoF\b/i.test(message) ? 'hof' : undefined;
  return [{ category: 'globals', type: 'global', payload: {
    source: mining ? 'mining' : 'globals', message,
    ...(timestamp ? { timestamp } : {}),
    ...(details ? { player: details[1], target: details[2], valuePed: details[3] } : {}),
    ...(distinction ? { distinction } : {}),
  } }];
}
