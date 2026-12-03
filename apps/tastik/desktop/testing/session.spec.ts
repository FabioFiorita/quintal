import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { desktopSession, isToken } from "../src/session.mjs";

let directory: string;
let file: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "tastik-session-"));
  file = join(directory, "session");
});

afterEach(() => rm(directory, { recursive: true, force: true }));

function keyring(backend = "gnome_libsecret", tag = "v11") {
  return {
    isAsyncEncryptionAvailable: async () => true,
    getSelectedStorageBackend: () => backend,
    encryptStringAsync: async (text: string) => Buffer.from(`${tag}:${text}`),
    decryptStringAsync: async (sealed: Buffer) => ({
      result: sealed.toString().slice(tag.length + 1),
    }),
  };
}

test("keeps the token encrypted on disk across restarts and forgets it on sign-out", async () => {
  const encryptor = keyring();
  await desktopSession({ file, encryptor, platform: "linux" }).set("token-1");
  expect((await readFile(file)).toString()).toBe("v11:token-1");
  expect((await stat(file)).mode & 0o777).toBe(0o600);

  const restarted = desktopSession({ file, encryptor, platform: "linux" });
  expect(await restarted.get()).toBe("token-1");
  await restarted.set(null);
  expect(await desktopSession({ file, encryptor, platform: "linux" }).get()).toBeNull();
  await expect(stat(file)).rejects.toThrow();
});

test("keeps the token only in memory when Linux has no keyring", async () => {
  const session = desktopSession({ file, encryptor: keyring("basic_text"), platform: "linux" });
  await session.set("token-1");
  expect(await session.get()).toBe("token-1");
  await expect(stat(file)).rejects.toThrow();
  expect(
    await desktopSession({ file, encryptor: keyring("basic_text"), platform: "linux" }).get(),
  ).toBeNull();
});

test("keeps the token only in memory when Linux falls back to Chromium's fixed key", async () => {
  const encryptor = keyring("gnome_libsecret", "v10");
  const session = desktopSession({ file, encryptor, platform: "linux" });
  await session.set("token-1");
  expect(await session.get()).toBe("token-1");
  await expect(stat(file)).rejects.toThrow();
});

test("uses the system keychain on macOS", async () => {
  const keychain = keyring("unknown", "v10");
  await desktopSession({ file, encryptor: keychain, platform: "darwin" }).set("token-1");
  expect(await desktopSession({ file, encryptor: keychain, platform: "darwin" }).get()).toBe(
    "token-1",
  );
});

test("starts signed out when the saved token can't be read", async () => {
  const encryptor = {
    ...keyring(),
    decryptStringAsync: async () => {
      throw new Error("The keyring was reset.");
    },
  };
  await desktopSession({ file, encryptor: keyring(), platform: "linux" }).set("token-1");
  expect(await desktopSession({ file, encryptor, platform: "linux" }).get()).toBeNull();
});

test("accepts only a token or nothing from the window", () => {
  expect(isToken("abc")).toBe(true);
  expect(isToken(null)).toBe(true);
  for (const value of ["", 42, undefined, {}, "x".repeat(5000)]) expect(isToken(value)).toBe(false);
});
