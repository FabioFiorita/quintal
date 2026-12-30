import type { CapshugCommands } from "@capshug/server/sandbox/commands";
import {
  connectSandbox,
  openSandbox,
  type Reach,
  type SandboxOptions,
} from "@quintal/sandbox/client";
import type { CapshugClient } from "./client.ts";
import { createCapshugClient } from "./features/medicines/adapters/http.ts";

type Connected = ReturnType<typeof connectSandbox<CapshugClient, CapshugCommands>>;

function capshugControls<Sandbox extends Connected>({ client, ask, ...controls }: Sandbox) {
  return {
    ...client,
    ...controls,
    alarmsOf: (deviceId: string) => ask("alarmsOf", deviceId),
    runJobs: () => ask("runJobs"),
    limitAiTo: (limit: number) => ask("limitAiTo", limit),
  };
}

export function connectCapshugSandbox(
  options: Reach & {
    readonly host: string;
    readonly connect: (reach: Reach) => CapshugClient;
  },
) {
  return capshugControls(connectSandbox<CapshugClient, CapshugCommands>(options));
}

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
  return capshugControls(
    await openSandbox<CapshugClient, CapshugCommands>({
      ...options,
      connect: (reach) =>
        createCapshugClient(options.host, { ...reach, newId, timeZone, language }),
    }),
  );
}

export type CapshugSandbox = Awaited<ReturnType<typeof openCapshugSandbox>>;

export type ConnectedCapshugSandbox = ReturnType<typeof connectCapshugSandbox>;
