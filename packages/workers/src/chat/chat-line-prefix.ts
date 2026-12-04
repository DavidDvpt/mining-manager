/** Extract an optional raw timestamp and channel envelope from a chat line. */
export function parseChatLinePrefix(line: string): {
  timestamp?: string;
  channel?: string;
  message: string;
} {
  const match = line.trim().match(/^(?:(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}|\d{2}:\d{2}:\d{2})\s+)?(?:\[([^\]]+)\]\s*(?:\[\]\s*)?)?(.*)$/);
  return {
    ...(match?.[1] ? { timestamp: match[1] } : {}),
    ...(match?.[2] ? { channel: match[2] } : {}),
    message: match?.[3] ?? '',
  };
}
