import { worldCommands, worldIdentities, type WorldSettings } from "@quintal/server/worlds";
import { createTestApp } from "./testing.ts";
import { catalogSample } from "./src/integrations/catalog/local.pure.ts";
import type { CapshugCommands } from "./world-commands.ts";

export async function openWorld({ origin, now }: WorldSettings) {
  const { socialSignIn } = await worldIdentities();
  const server = await createTestApp({ origin, now, socialSignIn });
  server.catalog.entries = [...catalogSample];
  return {
    fetch: server.fetch,
    dispose: server.dispose,
    commands: {
      ...worldCommands(server),
      async alarmsOf(deviceId: string) {
        const { results } = await server.db
          .prepare("SELECT dose_id AS doseId FROM alarm_coverage WHERE device_id = ?")
          .bind(deviceId)
          .all<{ doseId: string }>();
        return results.map(({ doseId }) => doseId);
      },
      runJobs: () => server.runJob(),
      limitAiTo: server.limitAiTo,
    } satisfies CapshugCommands & Record<string, unknown>,
  };
}
