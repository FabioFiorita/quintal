import type { ImportAnswer } from "./offer.ts";

export interface ImportStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
  removeItem(key: string): Promise<void> | void;
}

interface Remembered {
  answer?: ImportAnswer;
  afterImport?: true;
}

export function importOnDevice(storage: ImportStorage, app: string) {
  const key = (accountId: string) => `${app}.import.${accountId}`;
  async function read(accountId: string): Promise<Remembered> {
    const saved = await storage.getItem(key(accountId));
    if (saved === null) return {};
    try {
      const parsed: unknown = JSON.parse(saved);
      return typeof parsed === "object" && parsed !== null ? (parsed as Remembered) : {};
    } catch {
      return {};
    }
  }
  async function write(accountId: string, change: Remembered): Promise<void> {
    await storage.setItem(
      key(accountId),
      JSON.stringify({ ...(await read(accountId)), ...change }),
    );
  }
  return {
    answer: async (accountId: string) => (await read(accountId)).answer ?? null,
    remember: (accountId: string, answer: ImportAnswer) => write(accountId, { answer }),
    afterImportRan: async (accountId: string) => (await read(accountId)).afterImport === true,
    markAfterImportRan: (accountId: string) => write(accountId, { afterImport: true }),
    forget: async (accountId: string) => {
      await storage.removeItem(key(accountId));
    },
  };
}

export type ImportOnDevice = ReturnType<typeof importOnDevice>;
