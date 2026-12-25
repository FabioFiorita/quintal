import {
  aiChoiceOnDevice,
  isTurnedOff,
  type AiChoiceOnDevice,
  type AiChoiceStorage,
} from "./choice.ts";

export interface AiChoicesStorage extends AiChoiceStorage {
  removeItem(key: string): void | Promise<void>;
}

export type AiChoices = (accountId: string | undefined) => AiChoiceOnDevice;

const turnedOff = JSON.stringify({ enabled: false });

const nobodySignedIn: AiChoiceStorage = {
  getItem: () => turnedOff,
  setItem: () => undefined,
};

async function deviceWideOff(storage: AiChoicesStorage, key: string) {
  const deviceWide = await storage.getItem(key);
  return deviceWide !== null && isTurnedOff(deviceWide) ? turnedOff : null;
}

function accountStorage(storage: AiChoicesStorage, accountId: string): AiChoiceStorage {
  const accountKey = (key: string) => `${key}:${accountId}`;
  return {
    getItem: async (key) => {
      const own = await storage.getItem(accountKey(key));
      const kept = own ?? (await deviceWideOff(storage, key));
      if (own === null && kept !== null) await storage.setItem(accountKey(key), kept);
      await storage.removeItem(key);
      return kept;
    },
    setItem: (key, value) => storage.setItem(accountKey(key), value),
  };
}

export function aiChoices(storage: AiChoicesStorage): AiChoices {
  let current: { accountId: string | undefined; choice: AiChoiceOnDevice } | undefined;
  return (accountId) => {
    if (current === undefined || current.accountId !== accountId) {
      const kept = accountId ? accountStorage(storage, accountId) : nobodySignedIn;
      current = { accountId, choice: aiChoiceOnDevice(kept) };
    }
    return current.choice;
  };
}
