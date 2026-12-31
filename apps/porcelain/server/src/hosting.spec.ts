import { expect, test } from "vitest";
import { hostingFrom } from "./hosting.ts";

const env = {
  CLOUDFLARE_ACCOUNT_ID: "account",
  TUNNEL_ZONE_ID: "zone",
  TUNNEL_HOST: "porcelain-preview-*.example.com",
  TUNNEL_API_TOKEN: "token",
};

test("an empty list lets nobody link a computer", () => {
  expect(hostingFrom({ ...env, COMPUTER_OWNERS: "" }).owners).toEqual(new Set());
  expect(hostingFrom({ ...env, COMPUTER_OWNERS: "Ana@example.com, " }).owners).toEqual(
    new Set(["ana@example.com"]),
  );
});

test("a computer's address stays one level under the domain", () => {
  const { hostFor } = hostingFrom({ ...env, COMPUTER_OWNERS: "" });
  expect(hostFor("abc")).toBe("porcelain-preview-abc.example.com");
});
