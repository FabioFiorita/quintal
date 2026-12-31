import { z } from "zod";

export const settingsFile = "settings.json";

export const desktopSettingsSchema = z.object({
  name: z.string(),
  scheme: z.string(),
  server: z.url(),
  updates: z
    .object({
      from: z.union([z.object({ releases: z.url() }), z.object({ newest: z.url() })]),
      platforms: z.array(z.string()),
    })
    .nullable(),
});

export type DesktopSettings = z.infer<typeof desktopSettingsSchema>;
