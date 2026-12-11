import type { Subscription } from "../contracts/schemas.ts";

export interface OldPurchaseStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
}

interface Remembered {
  returning?: true;
  synced?: "carried_over" | "nothing";
  acknowledged?: true;
}

export function oldPurchaseOnDevice(storage: OldPurchaseStorage, app: string) {
  const key = (accountId: string) => `${app}.old-purchase.${accountId}`;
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
  async function write(accountId: string, change: Remembered) {
    await storage.setItem(
      key(accountId),
      JSON.stringify({ ...(await read(accountId)), ...change }),
    );
  }
  return {
    read,
    returning: (accountId: string) => write(accountId, { returning: true }),
    synced: (accountId: string, carriedOver: boolean) =>
      write(accountId, { synced: carriedOver ? "carried_over" : "nothing" }),
    acknowledge: (accountId: string) => write(accountId, { acknowledged: true }),
    /** For development tools: forgets the store check, so the next launch's check runs again. */
    checkAgain: (accountId: string) =>
      storage.setItem(key(accountId), JSON.stringify({ returning: true })),
  };
}

export type OldPurchaseOnDevice = ReturnType<typeof oldPurchaseOnDevice>;

export async function checkOldPurchase({
  account,
  returning,
  device,
  subscription,
  sync,
}: {
  account: string;
  returning: boolean;
  device: OldPurchaseOnDevice;
  subscription: () => Promise<Subscription>;
  sync: () => Promise<void>;
}) {
  const saved = await device.read(account);
  if (saved.synced !== undefined) {
    return {
      returning: true,
      carriedOver: saved.synced === "carried_over" && saved.acknowledged !== true,
    };
  }
  if (!returning && saved.returning !== true) return { returning: false, carriedOver: false };
  if (saved.returning !== true) await device.returning(account);
  if ((await subscription()).active) {
    await device.synced(account, false);
    return { returning: true, carriedOver: false };
  }
  await sync();
  const carriedOver = (await subscription()).active;
  await device.synced(account, carriedOver);
  return { returning: true, carriedOver };
}
