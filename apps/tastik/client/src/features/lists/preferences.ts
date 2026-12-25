import { savesPreferences } from "@quintal/api/client";
import type { UpdateAccountPreferences } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";

const preferencesKey = ["tastik", "preferences"] as const;

export const [preferencesQueryOptions, usePreferences] = tastik.query(
  preferencesKey,
  (client, signal) => client.preferences(signal),
);

export function updatePreferencesMutationOptions(client: TastikClient) {
  return savesPreferences(preferencesKey, (changes: UpdateAccountPreferences) =>
    client.updatePreferences(changes),
  );
}

export const useUpdatePreferences = tastik.change(updatePreferencesMutationOptions);
