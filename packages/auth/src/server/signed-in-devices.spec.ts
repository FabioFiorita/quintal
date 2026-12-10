import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { accountFetch, httpAccount } from "../client/adapters/http.ts";
import { exampleProduct } from "../client/adapters/testing.ts";
import { memorySessionStore } from "../client/session-store.ts";
import { authenticatorCode } from "../testing/index.ts";
import type { SignedOutDevices } from "./signed-in-devices.ts";
import { createAuthTestServer, testOrigin, testPhoneOrigin } from "./testing.ts";

let server: Awaited<ReturnType<typeof createAuthTestServer>>;
const signedOut: SignedOutDevices[] = [];

beforeAll(async () => {
  server = await createAuthTestServer({
    onDevicesSignedOut: async (devices) => {
      signedOut.push(devices);
    },
  });
});

afterAll(async () => {
  await server?.dispose();
});

beforeEach(async () => {
  signedOut.length = 0;
  await server.reset();
});

const ana = { email: "ana@example.com", password: "correct horse battery" };

function device(id?: string, userAgent = "Example (Pixel 8; Android 15)") {
  const session = memorySessionStore();
  const client = httpAccount({
    baseUrl: testOrigin,
    fetch: accountFetch({
      fetch: server.fetch,
      session,
      appOrigin: testPhoneOrigin,
      deviceId: id === undefined ? undefined : async () => id,
      userAgent,
    }),
    session,
    product: exampleProduct,
  });
  return Object.assign(client, { token: () => session.get() });
}

async function idOf(client: ReturnType<typeof device>) {
  return (await client.signedInDevices()).find(({ thisDevice }) => thisDevice)?.id ?? "";
}

describe("signed-in devices on the server", () => {
  test("leaves out a device whose sign-in has expired, and doesn't count it as signed out", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    await device("tablet-1").signIn(ana);
    await device("laptop-1").signIn(ana);
    await server.expireSessionsOf("tablet-1");
    expect((await phone.signedInDevices()).map(({ thisDevice }) => thisDevice)).toHaveLength(2);
    await phone.signOutOtherDevices();
    expect(signedOut).toEqual([expect.objectContaining({ signedOut: ["laptop-1"] })]);
  });

  test("lists each device by what it said it was, with no sign-in token", async () => {
    const phone = device("phone-1", "Example (Pixel 8; Android 15)");
    await phone.signUp(ana);
    await device("tablet-1", "Example (iPad; iPadOS 18.2)").signIn(ana);
    const devices = await phone.signedInDevices();
    expect(
      devices
        .map(({ userAgent, thisDevice }) => ({ userAgent, thisDevice }))
        .toSorted((a, b) => a.userAgent.localeCompare(b.userAgent)),
    ).toEqual([
      { userAgent: "Example (iPad; iPadOS 18.2)", thisDevice: false },
      { userAgent: "Example (Pixel 8; Android 15)", thisDevice: true },
    ]);
    for (const listed of devices) {
      expect(Object.keys(listed).toSorted()).toEqual([
        "id",
        "lastActiveAt",
        "thisDevice",
        "userAgent",
      ]);
    }
    expect(await server.sessionDevices()).toEqual(["phone-1", "tablet-1"]);
  });

  test("signing out the others tells the product which devices left and which stay", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    await device("tablet-1").signIn(ana);
    await device().signIn(ana);
    await phone.signOutOtherDevices();
    expect(signedOut).toEqual([
      {
        accountId: (await phone.session())?.account.id,
        signedOut: ["tablet-1"],
        stillSignedIn: ["phone-1"],
        unlistedSignedOut: true,
      },
    ]);
  });

  test("resetting a forgotten password tells the product every device left", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    await device().signIn(ana);
    const accountId = (await phone.session())?.account.id;
    await phone.requestPasswordReset({ email: ana.email });
    const link = server.lastEmail(ana.email, "reset_password")?.link ?? "";
    const token = /\/reset-password\/([^?]+)/.exec(link)?.[1] ?? "";
    await device().resetPassword({ token, password: "a brand new password" });
    expect(signedOut).toEqual([
      { accountId, signedOut: [], stillSignedIn: [], unlistedSignedOut: true },
    ]);
  });

  test("signing out one device tells the product that device left and the rest stay", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    const tablet = device("tablet-1");
    await tablet.signIn(ana);
    await device("laptop-1").signIn(ana);
    await phone.signOutDevice({ id: await idOf(tablet) });
    expect(signedOut).toEqual([
      expect.objectContaining({ signedOut: ["tablet-1"], unlistedSignedOut: false }),
    ]);
    expect(signedOut[0]?.stillSignedIn.toSorted()).toEqual(["laptop-1", "phone-1"]);
  });

  test("while a device that never said its id stays signed in, the unlisted devices aren't all signed out", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    const leaving = device();
    await leaving.signIn(ana);
    await device().signIn(ana);
    await phone.signOutDevice({ id: await idOf(leaving) });
    expect(signedOut).toEqual([
      expect.objectContaining({
        signedOut: [],
        stillSignedIn: ["phone-1"],
        unlistedSignedOut: false,
      }),
    ]);
  });

  test("another account's device, this device and an unknown id sign nothing out", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    const bob = device("bob-phone");
    await bob.signUp({ email: "bob@example.com", password: "another good password" });
    await phone.signOutDevice({ id: await idOf(bob) });
    await phone.signOutDevice({ id: await idOf(phone) });
    await phone.signOutDevice({ id: "no-such-session" });
    expect(signedOut).toEqual([]);
    expect(await bob.session()).not.toBeNull();
    expect(await phone.session()).not.toBeNull();
  });

  test("a device that signed in before it said its id is kept by the id it sends now", async () => {
    const old = device();
    await old.signUp(ana);
    await device("tablet-1").signIn(ana);
    const sameSessionWithId = httpAccount({
      baseUrl: testOrigin,
      fetch: accountFetch({
        fetch: server.fetch,
        session: { get: old.token, set: async () => {} },
        appOrigin: testPhoneOrigin,
        deviceId: async () => "phone-1",
      }),
      product: exampleProduct,
    });
    await sameSessionWithId.signOutOtherDevices();
    expect(signedOut).toEqual([
      expect.objectContaining({ signedOut: ["tablet-1"], stillSignedIn: ["phone-1"] }),
    ]);
  });

  test("turning on two-step sign-in starts a new session that keeps the device and stays this device", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    const setup = await phone.setUpTwoFactor({ password: ana.password });
    await phone.confirmTwoFactor({ code: await authenticatorCode(setup.authenticatorLink) });
    expect(await server.sessionDevices()).toEqual(["phone-1"]);
    expect(await phone.signedInDevices()).toEqual([expect.objectContaining({ thisDevice: true })]);
  });
});

describe("changing the password on the server", () => {
  test("slows down repeated attempts, like signing in", async () => {
    const phone = device("phone-1");
    await phone.signUp(ana);
    server.blocked.authAttempts = true;
    await expect(
      phone.changePassword({ currentPassword: "a guess", newPassword: "a brand new password" }),
    ).rejects.toMatchObject({ status: 429 });
    server.blocked.authAttempts = false;
    await phone.changePassword({
      currentPassword: ana.password,
      newPassword: "a brand new password",
    });
  });
});
