import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { expect, test } from "vitest";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { createApp, desktopOrigin, openApiDocument } from "./app.ts";

test("the server answers its health check under /api", async () => {
  const response = await createApp().request("/api/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("paths outside /api are not the server's", async () => {
  expect((await createApp().request("/health")).status).toBe(404);
});

test("the committed OpenAPI document matches the routes", async () => {
  const committed = await readFile(new URL("../openapi.json", import.meta.url), "utf8");
  expect(JSON.parse(committed), "Run pnpm openapi:generate").toEqual(openApiDocument());
});

test("lets the desktop app call the API with its token from tastik://app", async () => {
  const response = await createApp().request("/api/lists", {
    method: "OPTIONS",
    headers: {
      origin: desktopOrigin,
      "access-control-request-method": "POST",
      "access-control-request-headers": `authorization, content-type, ${tokenSessionHeader}, ${twoFactorCookieHeader}`,
    },
  });
  expect(response.headers.get("access-control-allow-origin")).toBe(desktopOrigin);
  expect(response.headers.get("access-control-allow-methods")?.split(",")).toEqual(
    expect.arrayContaining(["POST", "PUT", "DELETE"]),
  );
  expect(response.headers.get("access-control-allow-headers")?.split(",")).toEqual(
    expect.arrayContaining(["authorization", tokenSessionHeader, twoFactorCookieHeader]),
  );
  const signIn = await createApp().request("/api/health", { headers: { origin: desktopOrigin } });
  expect(signIn.headers.get("access-control-expose-headers")).toContain("set-auth-token");
});

test("doesn't open the API to other sites", async () => {
  const response = await createApp().request("/api/health", {
    headers: { origin: "https://example.com" },
  });
  expect(response.headers.get("access-control-allow-origin")).toBeNull();
});
