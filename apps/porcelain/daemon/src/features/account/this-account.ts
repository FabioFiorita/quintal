import { join } from "node:path";
import { accountOrigin } from "../../config.ts";
import type { DaemonContext } from "../../context.ts";
import { listen, type Answer } from "../../listen.ts";
import { createAccount } from "./account.ts";
import { cloudAt } from "./cloud.ts";
import { cloudflared, type Tunnels } from "./cloudflared.ts";
import { createDoor } from "../door/routes.ts";
import { linkFile } from "./link-file.ts";

const secondsBetweenBeats = 25;

export const thisAccount = (
  dataDir: string,
  { machine, now }: { machine: { name: string }; now: () => string },
  tunnels: Tunnels = cloudflared(dataDir),
  inside: () => { daemon: DaemonContext; inside: Answer; page: Answer },
) =>
  createAccount({
    origin: accountOrigin(),
    machine,
    now,
    file: linkFile(join(dataDir, "account.json")),
    tunnels,
    cloudAt,
    openDoor(link) {
      const door = createDoor();
      const doorway = { ...inside(), link, beat: secondsBetweenBeats * 1000 };
      return listen((request) => door.fetch(request, doorway), "127.0.0.1", 0);
    },
  });
