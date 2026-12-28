import type { SyncedTopic } from "@porcelain/contracts";
import { DaemonError } from "../../errors.ts";

export interface Cloud {
  putTopic: (topic: SyncedTopic) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
}

export function createCloud(
  { url, token }: { url: string; token: string },
  send: typeof fetch = fetch,
): Cloud {
  async function call(method: string, path: string, body?: unknown) {
    const answered = await send(new URL(path, url), {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    }).catch((error: unknown) => {
      throw new DaemonError("cloud_unavailable", String(error));
    });
    if (!answered.ok) throw new DaemonError("cloud_unavailable", `HTTP ${answered.status}`);
  }
  return {
    putTopic: (synced) => call("POST", "/api/synced-topics", synced),
    deleteProject: (projectId) => call("DELETE", `/api/synced-projects/${projectId}`),
  };
}
