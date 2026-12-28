import { readFile, rm, writeFile } from "node:fs/promises";

const guessableBackends = new Set(["basic_text", "unknown"]);
const fixedKeyMark = Buffer.from("v10");

export interface Encryptor {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  getSelectedStorageBackend(): string;
  encryptStringAsync(plainText: string): Promise<Buffer>;
  decryptStringAsync(encrypted: Buffer): Promise<{ result: string }>;
}

export function sealedFile(file: string, encryptor: Encryptor, platform: NodeJS.Platform) {
  const hasSystemKey = async () =>
    (await encryptor.isAsyncEncryptionAvailable()) &&
    (platform !== "linux" || !guessableBackends.has(encryptor.getSelectedStorageBackend()));

  async function seal(text: string) {
    if (!(await hasSystemKey())) return null;
    const sealed = await encryptor.encryptStringAsync(text);
    return platform === "linux" && sealed.indexOf(fixedKeyMark) === 0 ? null : sealed;
  }

  let written: Promise<unknown> = Promise.resolve();

  return {
    async read() {
      try {
        const sealed = await readFile(file);
        if (!(await hasSystemKey())) return null;
        return (await encryptor.decryptStringAsync(sealed)).result;
      } catch {
        return null;
      }
    },
    write(text: string | null) {
      const next = written.then(async () => {
        const sealed = text === null ? null : await seal(text);
        await (sealed ? writeFile(file, sealed, { mode: 0o600 }) : rm(file, { force: true }));
      });
      written = next.catch(() => {});
      return next;
    },
  };
}
