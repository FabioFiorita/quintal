import { expect, test } from "vitest";
import { rateLimits, type RateLimiter } from "./rate-limits.ts";

function limiter(allowedPerKey: number) {
  const seen = new Map<string, number>();
  const keys: string[] = [];
  const binding: RateLimiter = {
    limit: async ({ key }) => {
      keys.push(key);
      const count = (seen.get(key) ?? 0) + 1;
      seen.set(key, count);
      return { success: count <= allowedPerKey };
    },
  };
  return { binding, keys };
}

test("sign-in attempts are counted per caller IP, with one shared count when the IP is missing", async () => {
  const attempts = limiter(1);
  const { allowAuthAttempt } = rateLimits({
    AUTH_ATTEMPTS: attempts.binding,
    CHANGES: limiter(1).binding,
  });
  const from = (ip?: string) =>
    new Request("http://server.test/api/auth/sign-in/email", {
      method: "POST",
      headers: ip ? { "cf-connecting-ip": ip } : {},
    });

  expect(await allowAuthAttempt(from("203.0.113.1"))).toBe(true);
  expect(await allowAuthAttempt(from("203.0.113.1"))).toBe(false);
  expect(await allowAuthAttempt(from("203.0.113.2"))).toBe(true);
  expect(await allowAuthAttempt(from())).toBe(true);
  expect(await allowAuthAttempt(from())).toBe(false);
  expect(attempts.keys).toEqual([
    "203.0.113.1",
    "203.0.113.1",
    "203.0.113.2",
    "unknown",
    "unknown",
  ]);
});

test("changes are counted per account", async () => {
  const changes = limiter(1);
  const { allowChange } = rateLimits({
    AUTH_ATTEMPTS: limiter(1).binding,
    CHANGES: changes.binding,
  });

  expect(await allowChange("ana")).toBe(true);
  expect(await allowChange("ana")).toBe(false);
  expect(await allowChange("bia")).toBe(true);
  expect(changes.keys).toEqual(["ana", "ana", "bia"]);
});
