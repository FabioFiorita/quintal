import { savedFlag, type OldSettings } from "../device/old-app-data.ts";

export interface OldMoveFlags {
  readonly moved: string;
  readonly offered: string;
}

export type OldStores = "current" | "current-and-older" | "unknown";

export function oldStores(settings: OldSettings, flags: OldMoveFlags): OldStores {
  if (settings === null) return "unknown";
  if (savedFlag(settings, flags.moved)) return "current";
  return savedFlag(settings, flags.offered) ? "current-and-older" : "current";
}

export function canImportNow(stores: OldStores) {
  return stores === "current";
}
