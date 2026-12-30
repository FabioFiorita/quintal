import { orders } from "@porcelain/client";
import {
  commentTargetSchema,
  type SampleComment,
  sampleCommentSchema,
  themes,
  type Theme,
} from "@porcelain/contracts";
import { languageChoices } from "@porcelain/i18n";
import { keptOnDevice, useKeptOnDevice, type DeviceStorage } from "@quintal/api/client";
import * as SecureStore from "expo-secure-store";
import { z } from "zod";

const keychain: DeviceStorage = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};

const connectionSchema = z.union([
  z.object({ address: z.string(), token: z.string() }),
  z.object({ address: z.string(), computerId: z.string() }),
]);
export type Connection = z.infer<typeof connectionSchema>;

export const connection = keptOnDevice(keychain, "porcelain.connection", {
  start: null,
  read: (saved) => connectionSchema.safeParse(saved).data,
});

export const session = keptOnDevice(keychain, "porcelain.session", {
  start: null,
  read: (saved) => z.string().safeParse(saved).data,
});

const lookSchema = z.object({ theme: z.enum(themes), language: z.enum(languageChoices) });
export type Look = z.infer<typeof lookSchema>;
const firstLook: Look = { theme: "system" satisfies Theme, language: "system" };

export const look = keptOnDevice(keychain, "porcelain.look", {
  start: firstLook,
  read: (saved) => lookSchema.safeParse(saved).data,
});

const orderSchema = z.enum(orders);

export const changesOrder = keptOnDevice(keychain, "porcelain.changes", {
  start: orders[0],
  read: (saved) => orderSchema.safeParse(saved).data,
});

function latestOnly(device: DeviceStorage): DeviceStorage {
  let working = Promise.resolve();
  let latest: (() => void | Promise<void>) | undefined;
  const queue = (write: () => void | Promise<void>) => {
    latest = write;
    working = working.then(() => {
      const next = latest;
      latest = undefined;
      return next?.();
    });
    return working;
  };
  return {
    getItem: (key) => device.getItem(key),
    setItem: (key, value) => queue(() => device.setItem(key, value)),
    removeItem: (key) => queue(() => device.removeItem(key)),
  };
}

const draftSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  target: commentTargetSchema.optional(),
  body: z.string(),
});
export type Draft = z.infer<typeof draftSchema>;

export const drafts = keptOnDevice<readonly Draft[], readonly Draft[]>(
  latestOnly(keychain),
  "porcelain.drafts",
  { start: [], read: (saved) => z.array(draftSchema).safeParse(saved).data },
);

const keptSampleCommentSchema = sampleCommentSchema.extend({ projectId: z.string() });
export type KeptSampleComment = SampleComment & { readonly projectId: string };

export const sampleComments = keptOnDevice<
  readonly KeptSampleComment[],
  readonly KeptSampleComment[]
>(latestOnly(keychain), "porcelain.samples", {
  start: [],
  read: (saved) => z.array(keptSampleCommentSchema).safeParse(saved).data,
});

export const useKeptSampleComments = () => useKeptOnDevice(sampleComments);
export const useDrafts = () => useKeptOnDevice(drafts);
export const useChangesOrder = () => useKeptOnDevice(changesOrder);
export const useConnection = () => useKeptOnDevice(connection);
export const useAccountSession = () => useKeptOnDevice(session);
export const useLook = () => useKeptOnDevice(look);

export const changeLook = (changes: Partial<Look>) =>
  look.save({ ...(look.current() ?? firstLook), ...changes });

export function useConnected() {
  const found = useConnection();
  const signedIn = useAccountSession();
  if (found === undefined || signedIn === undefined) return undefined;
  return found && ("token" in found || signedIn) ? found : null;
}
