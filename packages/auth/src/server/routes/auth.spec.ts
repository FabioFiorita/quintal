import { expect, test } from "vitest";
import { createAuthTestServer } from "../testing.ts";

test("limits changes to two-factor protection and account deletion before handling them", async () => {
  const server = await createAuthTestServer();
  try {
    server.blocked.authAttempts = true;
    for (const path of [
      "two-factor/enable",
      "two-factor/disable",
      "two-factor/generate-backup-codes",
      "two-factor/verify-totp",
      "two-factor/verify-backup-code",
      "delete-user",
    ]) {
      const response = await server.fetch(`/api/auth/${path}`, { method: "POST" });
      expect(response.status, path).toBe(429);
      expect(await response.json()).toEqual({ error: "too_many_requests" });
    }
  } finally {
    await server.dispose();
  }
});
