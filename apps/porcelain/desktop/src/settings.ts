import { readFileSync, writeFileSync } from "node:fs";
import { localDaemonModes, type LocalDaemonMode } from "@porcelain/contracts";
import { z } from "zod";

const settingsSchema = z.object({ mode: z.enum(localDaemonModes).catch("off") });

export const keptMode = (file: string) => ({
  read(): LocalDaemonMode {
    try {
      return settingsSchema.parse(JSON.parse(readFileSync(file, "utf8"))).mode;
    } catch {
      return "off";
    }
  },
  keep: (mode: LocalDaemonMode) => writeFileSync(file, JSON.stringify({ mode })),
});
