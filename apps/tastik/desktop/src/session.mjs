import { readFile, rm, writeFile } from "node:fs/promises";

const unsafeLinuxBackends = new Set(["basic_text", "unknown"]);
const linuxFixedKeyTag = Buffer.from("v10");
const longestToken = 4096;

/** @param {unknown} token */
export function isToken(token) {
  return (
    token === null ||
    (typeof token === "string" && token.length > 0 && token.length <= longestToken)
  );
}

/** @typedef {{ isAsyncEncryptionAvailable(): Promise<boolean>, getSelectedStorageBackend(): string, encryptStringAsync(plainText: string): Promise<Buffer>, decryptStringAsync(encrypted: Buffer): Promise<{ result: string }> }} Encryptor */

/** @param {{ file: string, platform: NodeJS.Platform, encryptor: Encryptor }} options */
export function desktopSession({ file, encryptor, platform }) {
  /** @type {string | null | undefined} */
  let token;

  async function keyringProtected() {
    if (!(await encryptor.isAsyncEncryptionAvailable())) return false;
    return platform !== "linux" || !unsafeLinuxBackends.has(encryptor.getSelectedStorageBackend());
  }

  async function load() {
    if (!(await keyringProtected())) return null;
    try {
      return (await encryptor.decryptStringAsync(await readFile(file))).result;
    } catch {
      return null;
    }
  }

  /** @param {Buffer} sealed */
  function sealedByKeyring(sealed) {
    return (
      platform !== "linux" || !sealed.subarray(0, linuxFixedKeyTag.length).equals(linuxFixedKeyTag)
    );
  }

  return {
    async get() {
      if (token === undefined) token = await load();
      return token;
    },
    /** @param {string | null} next */
    async set(next) {
      token = next;
      if (next !== null && (await keyringProtected())) {
        const sealed = await encryptor.encryptStringAsync(next);
        if (sealedByKeyring(sealed)) {
          await writeFile(file, sealed, { mode: 0o600 });
          return;
        }
      }
      await rm(file, { force: true });
    },
  };
}
