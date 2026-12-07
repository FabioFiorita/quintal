import { Hono } from "hono";
import { expect, test } from "vitest";
import { appVersionHeader } from "../../contracts/app-version.ts";
import { requireAppVersion } from "./app-version.ts";

function server(file: { version: string; minimum?: string }) {
  const app = new Hono().basePath("/api");
  app.use(
    requireAppVersion(file, {
      open: ["/api/auth/sign-out", "/api/auth/delete-user", "/api/devices/*"],
    }),
  );
  app.all("*", (context) => context.json({ ok: true }));
  return (path: string, version?: string) =>
    app.request(path, { headers: version === undefined ? {} : { [appVersionHeader]: version } });
}

test("a build older than the minimum is asked to update, with the stable code", async () => {
  const request = server({ version: "5.10.0", minimum: "5.10.0" });
  for (const old of ["5.9.9", "4.20.0", "5.9.10"]) {
    const response = await request("/api/lists", old);
    expect(response.status, old).toBe(426);
    expect(await response.json()).toEqual({ error: "app_update_required" });
  }
  expect((await request("/api/lists", "5.10.0")).status).toBe(200);
  expect((await request("/api/lists", "5.10.1")).status).toBe(200);
  expect((await request("/api/lists", "6.0.0")).status).toBe(200);
});

test("never blocks a request without a readable version: a browser, an older client or a malformed header", async () => {
  const request = server({ version: "6.0.0", minimum: "6.0.0" });
  for (const version of [
    undefined,
    "",
    "5",
    "5.0",
    "5.0.0-beta",
    "5.0.0.1",
    "v5.0.0",
    "05.0.0",
    "a.b.c",
  ]) {
    expect((await request("/api/lists", version)).status, String(version)).toBe(200);
  }
});

test("never blocks anyone while the version file has no minimum", async () => {
  const request = server({ version: "6.0.0" });
  expect((await request("/api/lists", "0.0.1")).status).toBe(200);
});

test("never blocks the way out: signing out and deleting the account", async () => {
  const request = server({ version: "6.0.0", minimum: "6.0.0" });
  expect((await request("/api/auth/sign-out", "5.0.0")).status).toBe(200);
  expect((await request("/api/auth/delete-user", "5.0.0")).status).toBe(200);
  expect((await request("/api/auth/get-session", "5.0.0")).status).toBe(426);
  expect((await request("/api/devices/phone-1", "5.0.0")).status).toBe(200);
  expect((await request("/api/devices", "5.0.0")).status).toBe(426);
  expect((await request("/api/auth/sign-outside", "5.0.0")).status).toBe(426);
});

test("refuses a version file whose minimum is newer than its own version, or not written as major.minor.patch", () => {
  expect(() => server({ version: "5.0.0", minimum: "5.0.1" })).toThrow(
    /Keep the minimum at or below the version/,
  );
  expect(() => server({ version: "5.0", minimum: "5.0.0" })).toThrow(/major\.minor\.patch/);
});
