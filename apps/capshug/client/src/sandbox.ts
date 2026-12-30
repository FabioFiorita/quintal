import type { CapshugCommands } from "@capshug/server/sandbox/commands";
import { openSandbox, type SandboxOptions } from "@quintal/sandbox/client";
import type { CapshugClient } from "./client.ts";
import { createCapshugClient } from "./features/medicines/adapters/http.ts";

export interface CapshugSandboxOptions extends Omit<SandboxOptions<CapshugClient>, "connect"> {
  readonly newId: () => string;
  readonly timeZone?: () => string;
  readonly language?: string;
}

export async function openCapshugSandbox({
  newId,
  timeZone = () => "UTC",
  language = "en",
  ...options
}: CapshugSandboxOptions) {
  const { client, ask, ...sandbox } = await openSandbox<CapshugClient, CapshugCommands>({
    ...options,
    connect: (reach) => createCapshugClient(options.host, { ...reach, newId, timeZone, language }),
  });
  return {
    ...client,
    ...sandbox,
    alarmsOf: (deviceId: string) => ask("alarmsOf", deviceId),
    runJobs: () => ask("runJobs"),
    limitAiTo: (limit: number) => ask("limitAiTo", limit),
  };
}

export type CapshugSandbox = Awaited<ReturnType<typeof openCapshugSandbox>>;
