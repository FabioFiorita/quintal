import { z } from "zod";

export const settingsFile = "settings.json";

export const desktopSettingsSchema = z.object({
  server: z.url(),
  releases: z.object({ list: z.url(), platforms: z.array(z.string()) }).nullable(),
});

export type DesktopSettings = z.infer<typeof desktopSettingsSchema>;
