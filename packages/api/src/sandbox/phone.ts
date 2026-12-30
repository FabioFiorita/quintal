import { askSandbox, type SignedInSandbox } from "./client.ts";

interface PhoneStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  clear(): Promise<void>;
}

interface PhoneSession {
  get(): string | null | Promise<string | null>;
  set(token: string | null): void | Promise<void>;
}

const sandboxKey = "development.sandbox";

export function sandboxOnPhone<About>({
  host,
  about,
  storage,
  session,
  restart,
}: {
  host: string;
  about: About;
  storage: PhoneStorage;
  session: PhoneSession;
  restart: () => Promise<void>;
}) {
  async function forgetEverything() {
    await storage.clear();
    await session.set(null);
  }

  async function meet() {
    const [known, answer] = await Promise.all([
      storage.getItem(sandboxKey),
      askSandbox(host, fetch, "samples", [about]),
    ]);
    const samples = answer as SignedInSandbox;
    if (samples.id === known) return;
    if (known !== null) {
      await forgetEverything();
      await restart();
    }
    await session.set(samples.session);
    await storage.setItem(sandboxKey, samples.id);
  }

  const met = meet();

  return {
    fetch: ((input, init) => fetch(input, init)) satisfies typeof fetch,
    session: {
      get: () => met.then(() => session.get()),
      set: (token) => session.set(token),
    } satisfies PhoneSession,
    startOver: async () => {
      await askSandbox(host, fetch, "startOver", []);
      await forgetEverything();
    },
  };
}
