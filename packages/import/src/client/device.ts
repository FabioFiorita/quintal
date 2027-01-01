import type { DeviceStorage } from "@quintal/api/client";
import { importEvent, type ImportEvent } from "../contracts/events.ts";
import type { ImportAnswer, OldDataChecked } from "./offer.ts";

interface Remembered {
  answer?: ImportAnswer;
  afterImport?: true;
  checked?: true;
}

export function importOnDevice(storage: DeviceStorage, app: string) {
  const key = (accountId: string) => `${app}.import.${accountId}`;
  async function read(accountId: string): Promise<Remembered> {
    const saved = await storage.getItem(key(accountId));
    if (saved === null) return {};
    try {
      const parsed: unknown = JSON.parse(saved);
      return typeof parsed === "object" && parsed !== null ? parsed : {};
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
  const firstOpenedKey = `${app}.import.firstOpenedAt`;
  const signedInKey = `${app}.import.signedInHere`;
  return {
    firstOpened: async (now: Date) => {
      const saved = await storage.getItem(firstOpenedKey);
      if (saved !== null) return saved;
      const opened = now.toISOString();
      await storage.setItem(firstOpenedKey, opened);
      return opened;
    },
    signedInHere: async () => (await storage.getItem(signedInKey)) !== null,
    markSignedInHere: () => storage.setItem(signedInKey, "true"),
    forgetSignedInHere: () => storage.removeItem(signedInKey),
    answer: async (accountId: string) => (await read(accountId)).answer ?? null,
    remember: (accountId: string, answer: ImportAnswer) => write(accountId, { answer }),
    afterImportRan: async (accountId: string) => (await read(accountId)).afterImport === true,
    markAfterImportRan: (accountId: string) => write(accountId, { afterImport: true }),
    checked: async (accountId: string) => (await read(accountId)).checked === true,
    markChecked: (accountId: string) => write(accountId, { checked: true }),
    forget: async (accountId: string) => {
      await storage.removeItem(key(accountId));
    },
  };
}

export type ImportOnDevice = ReturnType<typeof importOnDevice>;

function importCheckedEvent(checked: OldDataChecked | "failed"): ImportEvent {
  return importEvent(
    "import_checked",
    checked === "failed"
      ? { result: "failed", current_store: "unknown", older_store: "unknown", stores: "not_read" }
      : {
          result: checked.result,
          current_store: checked.currentStore,
          older_store: checked.olderStore,
          stores: checked.stores === "current-and-older" ? "current_and_older" : checked.stores,
        },
  );
}

export async function recordCheckOnce({
  device,
  accountId,
  checked,
  record,
}: {
  device: ImportOnDevice;
  accountId: string;
  checked: OldDataChecked | "failed";
  record: (event: ImportEvent) => void;
}) {
  if (await device.checked(accountId)) return false;
  record(importCheckedEvent(checked));
  await device.markChecked(accountId);
  return true;
}
