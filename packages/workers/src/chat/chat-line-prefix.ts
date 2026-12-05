/** Extract an optional timestamp before or after the channel and return the message. */
export function parseChatLinePrefix(line: string): {
  timestamp?: string;
  channel?: string;
  message: string;
} {
  const match = line.trim().match(
    /^(?:(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}|\d{2}:\d{2}:\d{2})\s+)?(?:\[([^\]]+)\]\s*(?:\[\]\s*)?)?(?:\[(\d{2}:\d{2}:\d{2})\]\s*)?(.*)$/,
  );
  return {
    ...(match?.[1] || match?.[3]
      ? { timestamp: match[1] ?? match[3] }
      : {}),
    ...(match?.[2] ? { channel: match[2] } : {}),
    message: match?.[4] ?? '',
  };
}
