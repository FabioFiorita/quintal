import { OpenAPIHono } from "@hono/zod-openapi";
import { appVersionHeader } from "@quintal/api/contracts";
import { CodedError } from "@quintal/api/contracts/rules";
import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { expect, test } from "vitest";
import { serverApp, type ServerAppDependencies } from "./app.ts";

const desktop = "example://app";

class ShopError extends CodedError<"sold_out" | "supplier_failed"> {
  override readonly status = 503;
  override readonly isReported = this.code === "supplier_failed";
}

function server(minimum?: string) {
  const site = new OpenAPIHono<{ Bindings: ServerAppDependencies }>();
  const app = serverApp(site, {
    appVersion: { version: "2.0.0", minimum },
    phoneApp: { appIds: { production: "TEAM.example", development: "TEAM.example.dev" } },
    openToOldVersions: ["/api/devices/*"],
    origins: [desktop],
    exposedHeaders: ["item-created"],
  });
  app.get("/things/:thingId", (context) => {
    const { thingId } = context.req.param();
    if (thingId === "sold_out" || thingId === "supplier_failed") throw new ShopError(thingId);
    throw new Error("the database is locked");
  });
  const errors = createLocalServerErrorReporting(() => {});
  const bindings = {
    reporting: errors.reporting,
    allowAuthAttempt: async () => true,
    auth: { handler: async () => Response.json({}) },
  };
  return {
    errors,
    fetch: async (path: string, init?: RequestInit) => app.request(path, init, bindings),
  };
}

test("asks a build older than the minimum to update before it signs in, and still lets it sign out or delete the account", async () => {
  const { fetch } = server("2.0.0");
  const old = { origin: desktop, [appVersionHeader]: "1.9.0" };
  for (const path of ["/api/auth/get-session", "/api/auth/sign-in/email", "/api/things/1"]) {
    const response = await fetch(path, { method: "POST", headers: old });
    expect(response.status, path).toBe(426);
    expect(await response.json()).toEqual({ error: "app_update_required" });
    expect(response.headers.get("access-control-allow-origin")).toBe(desktop);
  }
  for (const path of ["auth/sign-out", "auth/delete-user", "devices/1", "webhooks/revenuecat"]) {
    const response = await fetch(`/api/${path}`, { method: "POST", headers: old });
    expect(response.status, path).not.toBe(426);
  }
});

test("lets only the product's own origins call the API, with the sign-in headers", async () => {
  const { fetch } = server();
  const ask = (origin: string) =>
    fetch("/api/things/1", {
      method: "OPTIONS",
      headers: { origin, "access-control-request-method": "PUT" },
    });
  const { headers } = await ask(desktop);
  expect(headers.get("access-control-allow-origin")).toBe(desktop);
  expect(headers.get("access-control-allow-methods")?.split(",")).toContain("PUT");
  expect(headers.get("access-control-allow-headers")?.split(",")).toEqual([
    "authorization",
    "content-type",
    tokenSessionHeader,
    twoFactorCookieHeader,
    appVersionHeader,
  ]);
  expect(headers.get("access-control-expose-headers")?.split(",")).toEqual([
    "set-auth-token",
    twoFactorCookieHeader,
    "item-created",
  ]);
  expect((await ask("https://example.com")).headers.get("access-control-allow-origin")).toBeNull();
});

test("answers a refusal with its code and reports only what failed, by its route pattern", async () => {
  const { fetch, errors } = server();
  const refused = await fetch("/api/things/sold_out");
  expect(refused.status).toBe(503);
  expect(await refused.json()).toEqual({ error: "sold_out" });
  expect(errors.read()).toEqual([]);

  expect(await (await fetch("/api/things/supplier_failed")).json()).toEqual({
    error: "supplier_failed",
  });
  await expect(fetch("/api/things/1")).rejects.toThrow("the database is locked");
  expect(errors.read()).toEqual(
    ["ShopError", "Error"].map((type) => ({
      type,
      causes: [],
      where: "request",
      task: "GET /api/things/:thingId",
    })),
  );
});
