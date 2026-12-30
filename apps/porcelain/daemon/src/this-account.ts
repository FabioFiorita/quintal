import { join } from "node:path";
import { accountOrigin } from "./config.ts";
import { listen, type Answer } from "./listen.ts";
import { createAccount, type Account, type AccountParts } from "./features/account/account.ts";
import { cloudAt } from "./features/account/cloud.ts";
import { cloudflared, type Tunnels } from "./features/account/cloudflared.ts";
import { createDoor } from "./features/door/routes.ts";
import { linkFile } from "./features/account/link-file.ts";

const secondsBetweenBeats = 20;

export function thisAccount(
  dataDir: string,
  {
    inside,
    token,
    tunnels = cloudflared(dataDir),
    ...parts
  }: Pick<AccountParts, "machine" | "now" | "onLinked" | "onUnlinked"> & {
    inside: Answer;
    token: string;
    tunnels?: Tunnels | undefined;
  },
): Account {
  const account: Account = createAccount({
    ...parts,
    origin: accountOrigin(),
    file: linkFile(join(dataDir, "account.json")),
    tunnels,
    cloudAt,
    openDoor({ host }) {
      const door = createDoor();
      const { now } = parts;
      const key = () => account.doorKey();
      const doorway = { host, key, inside, token, now, secondsBetweenBeats };
      return listen((request) => door.fetch(request, doorway), "127.0.0.1", 0);
    },
  });
  return account;
}
