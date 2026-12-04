import { parseClaim } from './claim.parser.ts';
import { parseReceivedItem } from './received-item.parser.ts';
import { parseGlobal } from './global.parser.ts';
import type { ChatEvent } from './chat-event.types.ts';
import type { ChatCategory } from './chat-parser.config.ts';

/** Parse a raw line without side effects and return an empty array for a non-match. */
export type ChatParser<Category extends ChatCategory> = (
  line: string,
) => readonly ChatEvent<Category>[];

/** A category can be configured before its parser is implemented. */
export type ChatParserRegistry = {
  readonly [Category in ChatCategory]?: ChatParser<Category>;
};

export const chatParserRegistry: ChatParserRegistry = {
  claims: parseClaim,
  receivedItems: parseReceivedItem,
  globals: parseGlobal,
};
