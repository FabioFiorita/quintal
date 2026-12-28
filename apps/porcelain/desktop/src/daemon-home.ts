import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { watch } from "node:fs/promises";
import { join } from "node:path";
import { addressFile, addressIn, openDataDir, tokenIn } from "@porcelain/daemon/config";
import type { Machine } from "./connection.ts";

const patience = 20_000;

export function daemonHome(dataDir: string) {
  const log = join(dataDir, "daemon.log");
  const written = addressFile(dataDir);

  const lastWords = () => readFileSync(log, "utf8").trim().split("\n").at(-1) ?? "";

  function clear() {
    openDataDir(dataDir);
    writeFileSync(log, "", { mode: 0o600 });
    rmSync(written, { force: true });
  }

  return {
    log,
    clear,
    lastWords,
    address: () => addressIn(dataDir) ?? null,
    machine(): Machine | null {
      const address = addressIn(dataDir);
      return address === undefined ? null : { address, token: tokenIn(dataDir) };
    },
    async listening(begin: () => Promise<unknown>) {
      clear();
      const seen = new AbortController();
      const signal = AbortSignal.any([seen.signal, AbortSignal.timeout(patience)]);
      const appears = async () => {
        for await (const _change of watch(dataDir, { signal })) if (existsSync(written)) return;
      };
      try {
        await Promise.all([appears(), begin()]);
      } catch (error) {
        throw new Error(lastWords() || (error instanceof Error ? error.message : ""), {
          cause: error,
        });
      } finally {
        seen.abort();
      }
    },
  };
}
