import {
  daemonErrorSchema,
  topicsSchema,
  type DaemonErrorCode,
  type Topic,
} from "@porcelain/contracts";
import type { z } from "zod";
import { addressOf, commandFor, openDataDir, SetupError, tokenIn } from "../config.ts";

const explained: Partial<Record<DaemonErrorCode, string>> = {
  not_linked: "Reviews are kept in an account. Run the link command and approve this computer",
  storage_full: "The account has no room left for pictures and videos. Delete an old review",
  file_too_large: "The file is too big to keep",
  already_linked: "This computer is already linked. Run the unlink command first. The account",
  no_cloudflared:
    "Cloudflare's cloudflared carries the connection, and it isn't installed. Get it at https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/ and run this again.",
  account_unreachable: "The account server doesn't answer",
};

export type DaemonClient = ReturnType<typeof connect>;

export function connect() {
  const dataDir = openDataDir(process.env.PORCELAIN_DATA_DIR);
  const url = addressOf(dataDir);
  const token = tokenIn(dataDir);

  async function call<Schema extends z.ZodType>(
    schema: Schema,
    method: string,
    path: string,
    body?: unknown,
  ): Promise<z.output<Schema>> {
    const answered = await fetch(new URL(`/api${path}`, url), {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
    }).catch(() => {
      throw new SetupError(
        `Porcelain isn't running at ${url}. Open its Mac app, or run: ${commandFor(dataDir)} daemon start`,
      );
    });
    if (answered.ok) {
      return schema.parse(answered.status === 204 ? undefined : await answered.json());
    }
    const { data } = daemonErrorSchema.safeParse(await answered.json().catch(() => undefined));
    throw new SetupError(
      data
        ? [explained[data.error] ?? data.error, data.detail].filter(Boolean).join(": ")
        : `HTTP ${answered.status}`,
    );
  }

  return {
    url,
    token,
    call,
    async topic(named: string): Promise<Topic> {
      const { topics } = await call(topicsSchema, "GET", "/topics");
      const found = topics.filter(({ id, slug }) => id === named || slug === named);
      if (found.length > 1) {
        const ids = found.map(({ id }) => id).join(", ");
        throw new SetupError(`Several projects have a topic ${named}. Use its id: ${ids}`);
      }
      if (!found[0]) throw new SetupError(`There is no topic ${named}.`);
      return found[0];
    },
  };
}
