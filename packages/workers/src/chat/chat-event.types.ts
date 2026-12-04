import type { ChatCategory } from './chat-parser.config.ts';

/** Common event shape. Each event can specify a literal type and its payload. */
export type ChatEvent<
  Category extends ChatCategory = ChatCategory,
  Type extends string = string,
  Payload = unknown,
> = {
  readonly category: Category;
  readonly type: Type;
  readonly payload: Payload;
};

/** A mining claim message; timestamps retain the exact text from the line. */
export type ClaimEvent =
  | ChatEvent<'claims', 'claim-found', { resource: string; timestamp?: string }>
  | ChatEvent<'claims', 'claim-depleted', { timestamp?: string }>;

/** Received item quantities and TT values are strings to preserve precision. */
export type ReceivedItemEvent = ChatEvent<'receivedItems', 'item-received', {
  item: string;
  quantity: string;
  ttValue?: string;
  timestamp?: string;
}>;

/** A global announcement, retaining the original message and decimal PED value. */
export type GlobalEvent = ChatEvent<'globals', 'global', {
  source: 'mining' | 'globals';
  message: string;
  timestamp?: string;
  player?: string;
  target?: string;
  valuePed?: string;
  distinction?: 'hof' | 'ath';
}>;
