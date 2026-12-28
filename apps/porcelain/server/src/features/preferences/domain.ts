import type { Preferences } from "@porcelain/contracts";

export interface PreferenceStore {
  read(accountId: string): Promise<Preferences | undefined>;
  save(accountId: string, preferences: Preferences): Promise<void>;
}

export const firstPreferences: Preferences = {
  theme: "system",
  language: null,
  defaultMachineId: null,
};
