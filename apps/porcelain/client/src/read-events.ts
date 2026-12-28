import { liveEventSchema, type LiveEvent } from "@porcelain/contracts";

export async function readEvents(
  { body }: { body: ReadableStream<Uint8Array> | null },
  onEvent: (event: LiveEvent) => void,
) {
  if (!body) return;
  const decoder = new TextDecoder();
  const reader = body.getReader();
  let waiting = "";
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    waiting += decoder.decode(part.value, { stream: true });
    const messages = waiting.split("\n\n");
    waiting = messages.pop() ?? "";
    for (const message of messages) {
      const data = message
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice("data:".length))
        .join("\n");
      const event = data && liveEventSchema.safeParse(JSON.parse(data));
      if (event && event.success) onEvent(event.data);
    }
  }
}
