import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { verifyApk } from "./development-apk.ts";

const name = "tastik-x86_64-native";
const file = name + ".apk";
const digest = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

test("only verified bytes reach a new destination", async () => {
  const dir = await mkdtemp(join(tmpdir(), "verify-apk-"));
  try {
    const apk = join(dir, file);
    const output = join(dir, "client.apk");
    const checksum = `${digest}  ${file}\n`;
    await writeFile(apk, "abc");
    for (const invalid of [
      checksum.replace(file, "other.apk"),
      checksum.replace(digest, "0".repeat(64)),
    ]) {
      await expect(verifyApk(apk, file, invalid, output)).rejects.toThrow("checksum mismatch");
    }
    expect(await verifyApk(apk, file, checksum, output)).toBe(digest);
    expect(await readFile(output, "utf8")).toBe("abc");
    await expect(verifyApk(apk, file, checksum, output)).rejects.toMatchObject({ code: "EEXIST" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
