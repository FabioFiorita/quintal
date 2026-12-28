import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { temporaryFolder } from "@porcelain/daemon/testing";
import { expect, test } from "vitest";
import { sealedFile } from "../src/sealed.ts";

const secret = JSON.stringify({ address: "http://studio:4920", token: "a-test-token" });
const turned = (text: string) => text.split("").toReversed().join("");

const encryptor = (backend: string, mark = "v11") => ({
  isAsyncEncryptionAvailable: async () => true,
  getSelectedStorageBackend: () => backend,
  encryptStringAsync: async (text: string) => Buffer.from(mark + turned(text)),
  decryptStringAsync: async (sealed: Buffer) => ({ result: turned(sealed.toString().slice(3)) }),
});

const machineFile = () => join(temporaryFolder(), "machine");

test("keeps the machine sealed by the system's key, in a file only its owner reads", async () => {
  const file = machineFile();
  const sealed = sealedFile(file, encryptor("gnome_libsecret"), "linux");
  await sealed.write(secret);
  expect(readFileSync(file, "utf8")).not.toContain("a-test-token");
  expect(statSync(file).mode & 0o777).toBe(0o600);
  expect(await sealed.read()).toBe(secret);
  await sealed.write(null);
  expect(existsSync(file)).toBe(false);
  expect(await sealed.read()).toBeNull();
});

test.for([encryptor("basic_text"), encryptor("gnome_libsecret", "v10")])(
  "writes nothing when Linux has no key of its own",
  async (guessable) => {
    const file = machineFile();
    await sealedFile(file, guessable, "linux").write(secret);
    expect(existsSync(file)).toBe(false);
  },
);
