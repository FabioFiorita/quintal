import { z } from "zod";

const version = z.string().min(1).max(64);

/**
 * What the desktop app's updater is doing, sent over the window's bridge. It carries a status
 * and, where it matters, the version; the screen writes the words.
 */
export const appUpdateStateSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("unavailable") }),
  z.object({ status: z.literal("idle") }),
  z.object({ status: z.literal("checking") }),
  z.object({ status: z.literal("current") }),
  z.object({ status: z.literal("available"), version }),
  z.object({ status: z.literal("downloading"), version }),
  z.object({ status: z.literal("restarting"), version }),
  z.object({ status: z.literal("failed"), step: z.enum(["check", "download"]) }),
]);

export type AppUpdateState = z.infer<typeof appUpdateStateSchema>;

/** The desktop app's update controls, as its preload script exposes them to the window. */
export interface DesktopAppUpdates {
  /** The version of the app that is running. */
  readonly running: string;
  read(): Promise<unknown>;
  check(): Promise<void>;
  install(): Promise<void>;
  /** Calls the listener with each state the updater reaches; the returned function stops it. */
  onState(listener: (state: unknown) => void): () => void;
}
