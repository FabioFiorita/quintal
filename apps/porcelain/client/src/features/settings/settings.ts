import type { ReviewSettings } from "@porcelain/contracts";
import { savesPreferences } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";

export const [, useReviewSettings] = query(keys.settings, (client) => client.settings());

export const useSaveSettings = change((client) =>
  savesPreferences(keys.settings, (settings: ReviewSettings) => client.saveSettings(settings)),
);
