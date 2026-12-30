import { sandboxCommands, sandboxIdentities, type SandboxSettings } from "@quintal/sandbox";
import { createTestApp } from "./testing.ts";
import { catalogSample } from "./src/integrations/catalog/local.pure.ts";
import type { CapshugCommands } from "./sandbox-commands.ts";

export async function openSandbox({ origin, now }: SandboxSettings) {
  const { socialSignIn } = await sandboxIdentities();
  const server = await createTestApp({ origin, now, socialSignIn });
  server.catalog.entries = [...catalogSample];
  return {
    fetch: server.fetch,
    dispose: () => server.dispose(),
    commands: {
      ...sandboxCommands(server),
      async alarmsOf(deviceId: string) {
        const { results } = await server.db
          .prepare("SELECT dose_id AS doseId FROM alarm_coverage WHERE device_id = ?")
          .bind(deviceId)
          .all<{ doseId: string }>();
        return results.map(({ doseId }) => doseId);
      },
      runJobs: () => server.runJob(),
      limitAiTo: (limit) => server.limitAiTo(limit),
    } satisfies CapshugCommands & Record<string, unknown>,
  };
}
