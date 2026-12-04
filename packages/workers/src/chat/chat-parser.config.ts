/** Default per-category switches for Entropia Universe chat parsing. */
export const chatParserConfig = {
  claims: false,
  receivedItems: false,
  globals: false,
  skills: false,
  combat: false,
  healing: false,
} as const;

export type ChatCategory = keyof typeof chatParserConfig;

export type ChatParserConfig = Readonly<Record<ChatCategory, boolean>>;
