import { z } from "zod";

export interface AiChoice {
  readonly enabled: boolean;
  readonly consented: boolean;
}

export interface AiChoiceStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
}

export interface AiChoiceOnDevice {
  readonly current: () => AiChoice | undefined;
  readonly load: () => Promise<AiChoice>;
  readonly allow: () => Promise<void>;
  readonly setEnabled: (enabled: boolean) => Promise<void>;
  readonly subscribe: (listener: () => void) => () => void;
}

export const aiChoiceStorageKey = "ai-choice";

const defaultAiChoice: AiChoice = { enabled: true, consented: false };

const storedSchema = z.object({ enabled: z.boolean(), aiConsent: z.boolean().default(false) });

function parseChoice(stored: string | null): AiChoice {
  if (stored === null) return defaultAiChoice;
  try {
    const parsed = storedSchema.safeParse(JSON.parse(stored));
    return parsed.success
      ? { enabled: parsed.data.enabled, consented: parsed.data.aiConsent }
      : defaultAiChoice;
  } catch {
    return defaultAiChoice;
  }
}

export function isTurnedOff(stored: string) {
  return !parseChoice(stored).enabled;
}

export function aiChoiceOnDevice(storage: AiChoiceStorage): AiChoiceOnDevice {
  const listeners = new Set<() => void>();
  let choice: AiChoice | undefined;
  let loading: Promise<AiChoice> | undefined;

  function settle(next: AiChoice) {
    choice = next;
    for (const listener of listeners) listener();
  }

  function load() {
    if (choice !== undefined) return Promise.resolve(choice);
    loading ??= Promise.resolve()
      .then(() => storage.getItem(aiChoiceStorageKey))
      .then(parseChoice, () => defaultAiChoice)
      .then((read) => {
        if (choice === undefined) settle(read);
        return choice ?? read;
      });
    return loading;
  }

  async function save(next: AiChoice) {
    settle(next);
    try {
      await storage.setItem(
        aiChoiceStorageKey,
        JSON.stringify({ enabled: next.enabled, aiConsent: next.consented }),
      );
    } catch {
      return;
    }
  }

  return {
    current: () => choice,
    load,
    allow: () => save({ enabled: true, consented: true }),
    setEnabled: (enabled) => save({ enabled, consented: false }),
    subscribe: (listener) => {
      listeners.add(listener);
      void load();
      return () => listeners.delete(listener);
    },
  };
}

export async function askBeforeAi(
  choice: AiChoiceOnDevice,
  ask: () => Promise<boolean>,
): Promise<boolean> {
  const { enabled, consented } = await choice.load();
  if (!enabled) return false;
  if (consented) return true;
  if (!(await ask())) return false;
  await choice.allow();
  return true;
}
