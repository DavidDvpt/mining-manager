import type { ClaimEvent } from './chat-event.types.ts';
import { parseChatLinePrefix } from './chat-line-prefix.ts';

/** Recognize claim discovery and depletion messages, preserving any timestamp. */
export function parseClaim(line: string): readonly ClaimEvent[] {
  const { timestamp, message } = parseChatLinePrefix(line);
  const found = message.match(/^You have claimed a resource! \(([^()]+)\)$/);
  const time = timestamp ? { timestamp } : {};
  if (found) return [{ category: 'claims', type: 'claim-found', payload: { resource: found[1], ...time } }];
  if (message === 'This resource is depleted') return [{ category: 'claims', type: 'claim-depleted', payload: time }];
  return [];
}
