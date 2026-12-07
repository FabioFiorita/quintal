import { expect, test } from "vitest";
import { createLocalKeychain } from "./local.ts";
import { sharedSessionStore } from "./session.ts";

const appGroup = "group.com.example.app";
const ownGroup = "TEAM123456.com.example.app";
const afterFirstUnlock = 1;

function setUp() {
  const local = createLocalKeychain({ ownGroup });
  const store = sharedSessionStore({
    key: "app.session",
    appGroup,
    ownGroup,
    keychain: local.keychain,
    afterFirstUnlock,
  });
  return { ...local, store };
}

test("a session saved before the app shared it stays signed in, and moves where the widget can read it", async () => {
  const { keychain, items, store } = setUp();
  await keychain.setItemAsync("app.session", "token-from-before");

  expect(await store.get()).toBe("token-from-before");
  expect(items()).toEqual([
    {
      group: appGroup,
      key: "app.session",
      value: "token-from-before",
      accessible: afterFirstUnlock,
    },
  ]);
  expect(await store.get()).toBe("token-from-before");
});

test("signing in saves the one session in the App Group, readable after the first unlock, and signing out removes it", async () => {
  const { items, store } = setUp();
  expect(await store.get()).toBeNull();
  expect(items()).toEqual([]);

  await store.set("new-token");
  expect(items()).toEqual([
    { group: appGroup, key: "app.session", value: "new-token", accessible: afterFirstUnlock },
  ]);

  await store.set(null);
  expect(items()).toEqual([]);
  expect(await store.get()).toBeNull();
});

test("signing out also removes a session from before the move, so it can't come back", async () => {
  const { keychain, items, store } = setUp();
  await keychain.setItemAsync("app.session", "token-from-before");

  await store.set(null);
  expect(items()).toEqual([]);
  expect(await store.get()).toBeNull();
});
