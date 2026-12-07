import { z } from "zod";

const version = z.string().min(1).max(64);

export const appUpdateStateSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("unavailable") }),
  z.object({ status: z.literal("idle") }),
  z.object({ status: z.literal("checking") }),
  z.object({ status: z.literal("current") }),
  z.object({ status: z.literal("available"), version }),
  z.object({ status: z.literal("downloading"), version }),
  z.object({ status: z.literal("restarting"), version }),
  z.object({ status: z.literal("failed"), step: z.enum(["check", "download", "install"]) }),
]);

export type AppUpdateState = z.infer<typeof appUpdateStateSchema>;

export interface DesktopAppUpdates {
  readonly running: string;
  read(): Promise<unknown>;
  check(): Promise<void>;
  install(): Promise<void>;
  onState(listener: (state: unknown) => void): () => void;
}
