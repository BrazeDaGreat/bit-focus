import type { UIMessage } from "ai";

const RECOVERY_KEY = "bitFocusInterrupted";

/** Persist the interrupted state with the conversation, including before any reply arrives. */
export function markInterrupted(messages: UIMessage[], interrupted: boolean): UIMessage[] {
  if (!messages.length) return messages;
  return messages.map((message, index) => {
    if (index !== messages.length - 1) return message;
    const metadata = message.metadata && typeof message.metadata === "object" && !Array.isArray(message.metadata)
      ? { ...message.metadata as Record<string, unknown> } : {};
    if (interrupted) metadata[RECOVERY_KEY] = true;
    else delete metadata[RECOVERY_KEY];
    return { ...message, metadata };
  });
}

export function isInterrupted(messages: UIMessage[]): boolean {
  const metadata = messages.at(-1)?.metadata;
  return !!metadata && typeof metadata === "object" && RECOVERY_KEY in metadata && metadata[RECOVERY_KEY] === true;
}

export function streamInterrupted(result: { isAbort: boolean; isError: boolean; isDisconnect: boolean; finishReason?: string }): boolean {
  return !result.isAbort && (result.isError || result.isDisconnect || result.finishReason == null);
}
