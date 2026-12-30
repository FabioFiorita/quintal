import type { SandboxSettings } from "@quintal/api/sandbox/host";
import { sandboxIdentities } from "@quintal/auth/sandbox";
import { sandboxOf } from "@quintal/sandbox";
import type { TestServerOverrides } from "@quintal/server/testing";
import type { TastikCommands } from "./sandbox-commands.ts";
import { createTestApp, type TestStorage } from "./testing.ts";

export type SandboxOverrides = Pick<TestServerOverrides, "answerAi" | "onAccountEmail">;

async function memoryStorage(): Promise<TestStorage> {
  const stored = new Map<string, Blob>();
  return {
    files: {
      async put(key, body, type) {
        const file = await new Response(body, { headers: { "content-type": type } }).blob();
        stored.set(key, file);
        return file.size;
      },
      async get(key) {
        const file = stored.get(key);
        return file && { body: file.stream(), size: file.size };
      },
      async delete(keys) {
        for (const key of keys) stored.delete(key);
      },
    },
    thumbnails: { thumbnail: (image) => new Response(image).arrayBuffer() },
    keys: async () => [...stored.keys()],
    dispose: async () => stored.clear(),
  };
}

export async function openSandbox(settings: SandboxSettings, overrides: SandboxOverrides = {}) {
  const { socialSignIn } = await sandboxIdentities();
  let aiRequestsPerMonth: number | undefined;
  const server = await createTestApp({
    ...settings,
    ...overrides,
    socialSignIn,
    storage: memoryStorage,
    limits: () => (aiRequestsPerMonth === undefined ? undefined : { aiRequestsPerMonth }),
  });
  const sandbox = sandboxOf(server, {
    limitAiTo(limit: number) {
      aiRequestsPerMonth = limit;
    },
    async forgetStarterList() {
      await server.db.prepare("DELETE FROM starter_lists").run();
    },
  } satisfies TastikCommands);
  return { ...sandbox, openSocket: server.openLiveSocket };
}
