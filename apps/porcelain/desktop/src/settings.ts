import { readFileSync, writeFileSync } from "node:fs";
import { localDaemonModes, machineChoices } from "@porcelain/contracts";
import { z } from "zod";

const settingsSchema = z.object({
  mode: z.enum(localDaemonModes).catch("off"),
  using: z.enum(machineChoices).nullable().catch(null),
  computer: z.url().nullable().catch(null),
});
type Settings = z.infer<typeof settingsSchema>;

function settingsIn(file: string): Settings {
  try {
    return settingsSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return { mode: "off", using: null, computer: null };
  }
}

export function keptSettings(file: string) {
  let settings = settingsIn(file);
  return {
    read: () => settings,
    keep(change: Partial<Settings>) {
      settings = { ...settings, ...change };
      writeFileSync(file, JSON.stringify(settings));
    },
  };
}
