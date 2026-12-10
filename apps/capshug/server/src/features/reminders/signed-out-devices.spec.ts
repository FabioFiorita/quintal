import type { Device, RegisterDevice } from "@capshug/contracts";
import { deviceIdHeader, tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const server = await createTestApp();
afterAll(() => server.dispose());
beforeEach(() => server.reset());

const password = "correct horse battery";
let pushTokens = 0;

async function signIn(email: string, deviceId: string | null, signUp = false, secret = password) {
  const response = await server.fetch(
    `${testOrigin}/api/auth/${signUp ? "sign-up" : "sign-in"}/email`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [tokenSessionHeader]: "true",
        ...(deviceId === null ? {} : { [deviceIdHeader]: deviceId }),
      },
      body: JSON.stringify({ email, password: secret, ...(signUp ? { name: "" } : {}) }),
    },
  );
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

function signInWith(email: string, secret: string) {
  return signIn(email, crypto.randomUUID(), false, secret);
}

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function phone(email: string, { signUp = false, saysItsId = true } = {}) {
  const id = crypto.randomUUID();
  const token = await signIn(email, saysItsId ? id : null, signUp);
  pushTokens += 1;
  const response = await call(token, "POST", "/devices", {
    id,
    pushToken: `ExponentPushToken[signed-out-${pushTokens}]`,
    platform: "android",
    language: "en",
    criticalAlertsEnabled: false,
  } satisfies RegisterDevice);
  expect(response.status).toBe(200);
  return { id, token };
}

async function reminderDevices(token: string) {
  const response = await call(token, "GET", "/devices");
  expect(response.status).toBe(200);
  return ((await response.json()) as Device[]).map(({ id }) => id).toSorted();
}

async function sessionIdOf(token: string) {
  const response = await call(token, "GET", "/auth/signed-in-devices");
  const devices = (await response.json()) as { id: string; thisDevice: boolean }[];
  return devices.find(({ thisDevice }) => thisDevice)?.id ?? "";
}

const ana = "ana@example.com";

describe("ACC-5: devices signed out from Settings stop getting reminders", () => {
  test("signing out the other devices removes their reminders and keeps this phone's", async () => {
    const pixel = await phone(ana, { signUp: true });
    const tablet = await phone(ana);
    const laptop = await phone(ana);
    const response = await call(pixel.token, "POST", "/auth/sign-out-other-devices", {});
    expect(response.status).toBe(200);
    expect(await reminderDevices(pixel.token)).toEqual([pixel.id]);
    expect((await call(tablet.token, "GET", "/devices")).status).toBe(401);
    expect((await call(laptop.token, "GET", "/devices")).status).toBe(401);
  });

  test("signing out one device removes only that device's reminders", async () => {
    const pixel = await phone(ana, { signUp: true });
    const tablet = await phone(ana);
    const laptop = await phone(ana);
    const response = await call(pixel.token, "POST", "/auth/sign-out-device", {
      id: await sessionIdOf(tablet.token),
    });
    expect(response.status).toBe(200);
    expect(await reminderDevices(pixel.token)).toEqual([pixel.id, laptop.id].toSorted());
  });

  test("an id from another account removes nothing from either account", async () => {
    const pixel = await phone(ana, { signUp: true });
    const bob = await phone("bob@example.com", { signUp: true });
    await call(pixel.token, "POST", "/auth/sign-out-device", { id: await sessionIdOf(bob.token) });
    expect(await reminderDevices(bob.token)).toEqual([bob.id]);
    expect(await reminderDevices(pixel.token)).toEqual([pixel.id]);
  });

  test("a device that signed in before phones said their id loses its reminders too, and the others keep theirs", async () => {
    const pixel = await phone(ana, { signUp: true });
    const older = await phone(ana, { saysItsId: false });
    const laptop = await phone(ana);
    await call(pixel.token, "POST", "/auth/sign-out-device", {
      id: await sessionIdOf(older.token),
    });
    expect(await reminderDevices(pixel.token)).toEqual([pixel.id, laptop.id].toSorted());
  });

  test("a device that signed in before phones said their id keeps its reminders while it stays signed in", async () => {
    const pixel = await phone(ana, { signUp: true });
    const leaving = await phone(ana, { saysItsId: false });
    const staying = await phone(ana, { saysItsId: false });
    await call(pixel.token, "POST", "/auth/sign-out-device", {
      id: await sessionIdOf(leaving.token),
    });
    expect((await call(leaving.token, "GET", "/devices")).status).toBe(401);
    expect(await reminderDevices(staying.token)).toContain(staying.id);
  });
});

async function resetPassword(email: string, newPassword: string) {
  const requested = await server.fetch(`${testOrigin}/api/auth/request-password-reset`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify({ email, redirectTo: "/reset-password" }),
  });
  expect(requested.status).toBe(200);
  const link = server.lastEmail(email, "reset_password")?.link ?? "";
  const token = /\/reset-password\/([^?]+)/.exec(link)?.[1] ?? "";
  const reset = await server.fetch(`${testOrigin}/api/auth/reset-password`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify({ newPassword, token }),
  });
  expect(reset.status).toBe(200);
}

describe("ACC-5: resetting a forgotten password stops reminders on every signed-out device", () => {
  test("after the reset, a fresh sign-in finds none of the old devices", async () => {
    const pixel = await phone(ana, { signUp: true });
    const older = await phone(ana, { saysItsId: false });
    const bob = await phone("bob@example.com", { signUp: true });
    await resetPassword(ana, "a brand new password");

    expect((await call(pixel.token, "GET", "/devices")).status).toBe(401);
    expect((await call(older.token, "GET", "/devices")).status).toBe(401);
    const fresh = await signInWith(ana, "a brand new password");
    expect(await reminderDevices(fresh)).toEqual([]);
    expect(await reminderDevices(bob.token)).toEqual([bob.id]);
  });
});
