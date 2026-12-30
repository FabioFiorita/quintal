import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { watch } from "node:fs/promises";
import { join } from "node:path";
import {
  accountLinkSchema,
  daemonErrorSchema,
  type AccountLink,
  type LinkStart,
} from "@porcelain/contracts";
import { addressFile, addressIn, openDataDir, tokenIn } from "@porcelain/daemon/config";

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

  const askAccount = async (method: "GET" | "POST") =>
    fetch(`${addressIn(dataDir)}/api/account`, {
      method,
      headers: { authorization: `Bearer ${tokenIn(dataDir)}` },
      signal: AbortSignal.timeout(patience),
    });

  return {
    log,
    clear,
    lastWords,
    address: () => addressIn(dataDir) ?? null,
    async account(): Promise<AccountLink | null> {
      const answered = await askAccount("GET").catch(() => null);
      return answered?.ok ? accountLinkSchema.parse(await answered.json()) : null;
    },
    async startLink(): Promise<LinkStart> {
      const answered = await askAccount("POST").catch(() => null);
      const said = await answered?.json();
      const { data: link } = accountLinkSchema.safeParse(said);
      if (link?.status === "waiting") return { code: link.approveAt.split("/link/")[1]! };
      const isMissing = daemonErrorSchema.safeParse(said).data?.error === "no_cloudflared";
      return { problem: isMissing ? "no_cloudflared" : "not_started" };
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
