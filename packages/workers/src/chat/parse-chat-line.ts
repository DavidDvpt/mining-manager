import type { ChatEvent } from './chat-event.types.ts';
import {
  chatParserConfig,
  type ChatCategory,
  type ChatParserConfig,
} from './chat-parser.config.ts';
import {
  chatParserRegistry,
  type ChatParserRegistry,
} from './chat-parser.registry.ts';

export type ChatParsingOptions = {
  readonly categories?: ChatParserConfig;
  readonly parsers?: ChatParserRegistry;
};

const chatCategories = Object.keys(chatParserConfig) as ChatCategory[];

/**
 * Pass the raw line to each enabled, registered parser in configuration order.
 * Returns their events in order, or an empty array if none match.
 */
export function parseChatLine(
  line: string,
  {
    categories = chatParserConfig,
    parsers = chatParserRegistry,
  }: ChatParsingOptions = {},
): ChatEvent[] {
  const events: ChatEvent[] = [];

  for (const category of chatCategories) {
    const parser = parsers[category];
    if (categories[category] && parser) {
      events.push(...parser(line));
    }
  }

  return events;
}
