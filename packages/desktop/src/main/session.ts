import { readFile, rm, writeFile } from "node:fs/promises";
import { z } from "zod";

const unsafeLinuxBackends = new Set(["basic_text", "unknown"]);
const linuxFixedKeyTag = Buffer.from("v10");

export const tokenSchema = z.string().min(1).max(4096);

export interface Encryptor {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  getSelectedStorageBackend(): string;
  encryptStringAsync(plainText: string): Promise<Buffer>;
  decryptStringAsync(encrypted: Buffer): Promise<{ result: string }>;
}

export function desktopSession({
  file,
  encryptor,
  platform,
}: {
  file: string;
  encryptor: Encryptor;
  platform: NodeJS.Platform;
}) {
  let token: string | null | undefined;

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

  const sealedByKeyring = (sealed: Buffer) =>
    platform !== "linux" || !sealed.subarray(0, linuxFixedKeyTag.length).equals(linuxFixedKeyTag);

  return {
    async get() {
      if (token === undefined) token = await load();
      return token;
    },
    async set(next: string | null) {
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
