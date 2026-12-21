import type { ReceivedItemEvent } from './chat-event.types.ts';
import { parseChatLinePrefix } from './chat-line-prefix.ts';

/** Recognize a received item, drop the brackets the game puts around its name, and keep quantity and TT as text. */
export function parseReceivedItem(line: string): readonly ReceivedItemEvent[] {
  const { timestamp, message } = parseChatLinePrefix(line);
  const match = message.match(
    /^You received (.+?) x \((\d+)\) Value:(?:\s*(\d+(?:\.\d+)?) PED)?\s*$/,
  );
  if (!match) return [];
  return [
    {
      category: 'receivedItems',
      type: 'item-received',
      payload: {
        item: match[1].replace(/^\[(.+)\]$/, '$1'),
        quantity: match[2],
        ...(match[3] ? { ttValue: match[3] } : {}),
        ...(timestamp ? { timestamp } : {}),
      },
    },
  ];
}
