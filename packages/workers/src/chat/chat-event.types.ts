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
