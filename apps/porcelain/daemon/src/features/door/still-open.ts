import { createScheduler } from "../../scheduler.ts";

const stillHere = new TextEncoder().encode(": still here\n\n");

export function whileOpen(
  body: ReadableStream<Uint8Array>,
  isOpen: () => Promise<boolean>,
  pause: number,
) {
  const reader = body.getReader();
  const scheduler = createScheduler();
  const mayGoOn = () => isOpen().catch(() => false);

  async function end() {
    scheduler.stop();
    await reader.cancel();
  }

  return new ReadableStream<Uint8Array>({
    start(controller) {
      scheduler.every(pause, async () => {
        if (await mayGoOn()) return controller.enqueue(stillHere);
        await end();
      });
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done || !(await mayGoOn())) {
        await end();
        return controller.close();
      }
      controller.enqueue(value);
    },
    cancel: end,
  });
}
