import type { CapshugCommands } from "@capshug/server/world/commands";
import { openWorld, type Plan, type WorldOptions } from "@quintal/server/worlds/client";
import type { CapshugClient } from "./client.ts";
import { createCapshugClient } from "./features/medicines/adapters/http.ts";

export interface CapshugWorldOptions extends Omit<WorldOptions<CapshugClient>, "connect"> {
  readonly newId: () => string;
  readonly timeZone?: () => string;
  readonly language?: string;
}

export async function openCapshugWorld({
  newId,
  timeZone = () => "UTC",
  language = "en",
  ...options
}: CapshugWorldOptions) {
  const { client, ask, ...world } = await openWorld<CapshugClient, CapshugCommands>({
    ...options,
    connect: (reach) => createCapshugClient(options.host, { ...reach, newId, timeZone, language }),
  });
  return {
    ...client,
    ...world,
    alarmsOf: (deviceId: string) => ask("alarmsOf", deviceId),
    runJobs: () => ask("runJobs"),
    limitAiTo: (limit: number) => ask("limitAiTo", limit),
  };
}

export type CapshugWorld = Awaited<ReturnType<typeof openCapshugWorld>>;
