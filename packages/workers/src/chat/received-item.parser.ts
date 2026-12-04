import type { ReceivedItemEvent } from './chat-event.types.ts';
import { parseChatLinePrefix } from './chat-line-prefix.ts';

/** Recognize a received item and retain its quantity and optional TT as text. */
export function parseReceivedItem(line: string): readonly ReceivedItemEvent[] {
  const { timestamp, message } = parseChatLinePrefix(line);
  const match = message.match(/^You received (.+?) x \((\d+)\) Value:(?:\s*(\d+(?:\.\d+)?) PED)?\s*$/);
  if (!match) return [];
  return [{ category: 'receivedItems', type: 'item-received', payload: {
    item: match[1], quantity: match[2],
    ...(match[3] ? { ttValue: match[3] } : {}),
    ...(timestamp ? { timestamp } : {}),
  } }];
}
