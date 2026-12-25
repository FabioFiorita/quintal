import type { DeviceStorage } from "@quintal/api/client";
import { aiChoiceOnDevice, type AiChoiceOnDevice } from "./choice.ts";

export type AiChoices = (accountId: string | undefined) => AiChoiceOnDevice;

const turnedOff = JSON.stringify({ enabled: false });

const nobodySignedIn: DeviceStorage = {
  getItem: () => turnedOff,
  setItem: () => undefined,
  removeItem: () => undefined,
};

async function deviceWideOff(storage: DeviceStorage) {
  const deviceWide = await aiChoiceOnDevice(storage).saved();
  return deviceWide.enabled ? null : turnedOff;
}

function accountStorage(storage: DeviceStorage, accountId: string): DeviceStorage {
  const accountKey = (key: string) => `${key}:${accountId}`;
  return {
    getItem: async (key) => {
      const own = await storage.getItem(accountKey(key));
      const kept = own ?? (await deviceWideOff(storage));
      if (own === null && kept !== null) await storage.setItem(accountKey(key), kept);
      await storage.removeItem(key);
      return kept;
    },
    setItem: (key, value) => storage.setItem(accountKey(key), value),
    removeItem: (key) => storage.removeItem(accountKey(key)),
  };
}

export function aiChoices(storage: DeviceStorage): AiChoices {
  let current: { accountId: string | undefined; choice: AiChoiceOnDevice } | undefined;
  return (accountId) => {
    if (current === undefined || current.accountId !== accountId) {
      const kept = accountId ? accountStorage(storage, accountId) : nobodySignedIn;
      current = { accountId, choice: aiChoiceOnDevice(kept) };
    }
    return current.choice;
  };
}
