import { orders, supportingChoices } from "@porcelain/client";
import { themes, type Theme } from "@porcelain/contracts";
import { keptOnDevice, useKeptOnDevice, type DeviceStorage } from "@quintal/api/client";
import { locales } from "@quintal/i18n/locales";
import * as SecureStore from "expo-secure-store";
import { z } from "zod";

const keychain: DeviceStorage = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};

const connectionSchema = z.object({ address: z.string(), token: z.string() });
export type Connection = z.infer<typeof connectionSchema>;

export const connection = keptOnDevice(keychain, "porcelain.connection", {
  start: null,
  read: (saved) => connectionSchema.safeParse(saved).data,
});

export const languages = ["system", ...locales] as const;

const lookSchema = z.object({ theme: z.enum(themes), language: z.enum(languages) });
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

const supportingSchema = z.enum(supportingChoices);

export const supportingFiles = keptOnDevice(keychain, "porcelain.supporting", {
  start: supportingChoices[0],
  read: (saved) => supportingSchema.safeParse(saved).data,
});

export const useSupportingFiles = () => useKeptOnDevice(supportingFiles);
export const useChangesOrder = () => useKeptOnDevice(changesOrder);
export const useConnection = () => useKeptOnDevice(connection);
export const useLook = () => useKeptOnDevice(look);

export const changeLook = (changes: Partial<Look>) =>
  look.save({ ...(look.current() ?? firstLook), ...changes });
