import { once } from "node:events";
import { Worker } from "node:worker_threads";

const threads = new Map<string, ReturnType<typeof start>>();

async function start(module: string) {
  const thread = new Worker(new URL("./thread.ts", import.meta.url), { workerData: module });
  const [port] = (await once(thread, "message")) as [number];
  thread.unref();
  return `http://127.0.0.1:${port}` as const;
}

export function sandboxesOnThread(file: string) {
  const module = new URL(file, "file:").href;
  const address = threads.get(module) ?? start(module);
  threads.set(module, address);
  return address;
}
