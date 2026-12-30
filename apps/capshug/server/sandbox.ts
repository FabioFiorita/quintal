import type { SandboxSettings } from "@quintal/api/sandbox/host";
import { sandboxIdentities } from "@quintal/auth/sandbox";
import { sandboxOf } from "@quintal/sandbox";
import type { TestServerOverrides } from "@quintal/server/testing";
import type { CapshugCommands } from "./sandbox-commands.ts";
import { catalogSample } from "./src/integrations/catalog/local.pure.ts";
import { createTestApp } from "./testing.ts";

export type SandboxOverrides = Pick<TestServerOverrides, "answerAi" | "onAccountEmail">;

export async function openSandbox(settings: SandboxSettings, overrides: SandboxOverrides = {}) {
  const { socialSignIn } = await sandboxIdentities();
  const server = await createTestApp({ ...settings, ...overrides, socialSignIn });
  server.catalog.entries = [...catalogSample];
  return sandboxOf(server, {
    async alarmsOf(deviceId: string) {
      const { results } = await server.db
        .prepare("SELECT dose_id AS doseId FROM alarm_coverage WHERE device_id = ?")
        .bind(deviceId)
        .all<{ doseId: string }>();
      return results.map(({ doseId }) => doseId);
    },
    runJobs: () => server.runJob(),
    limitAiTo: (limit: number) => server.limitAiTo(limit),
  } satisfies CapshugCommands);
}
