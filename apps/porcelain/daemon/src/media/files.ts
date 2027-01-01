import { constants, openAsBlob } from "node:fs";
import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DaemonError } from "../errors.ts";
import type { Account } from "../features/account/account.ts";
import { realFileInside } from "../git/paths.ts";
import { joined } from "../joined.ts";
import type { Store } from "../store.ts";
import { pageToLend } from "./briefing-page.ts";
import { mediaTypeOf } from "./types.ts";

const largestFile = 95 * 1024 * 1024;

export type Files = ReturnType<typeof openFiles>;

export function openFiles({
  folder,
  store,
  account,
}: {
  folder: string;
  store: Store;
  account: Account;
}) {
  let lending = Promise.resolve();

  async function placeFor(topicId: string, name: string) {
    const place = join(folder, topicId, name);
    await mkdir(dirname(place), { recursive: true });
    return place;
  }

  async function shownAs(topicId: string, name: string) {
    const type = mediaTypeOf(name);
    if (type === undefined) throw new DaemonError("not_found");
    const path = await realFileInside(join(folder, topicId), name);
    const page = store.explainers
      .list(topicId)
      .find(({ assetDir, entry }) => `${assetDir}/${entry}` === name);
    const file = page
      ? new Blob([pageToLend(await readFile(path, "utf8"), page)])
      : await openAsBlob(path);
    return { name, type, file };
  }

  const files = {
    async keep(topicId: string, name: string, path: string) {
      if ((await stat(path)).size > largestFile) throw new DaemonError("file_too_large", path);
      await copyFile(path, await placeFor(topicId, name), constants.COPYFILE_FICLONE);
    },
    write: async (topicId: string, name: string, text: string) =>
      writeFile(await placeFor(topicId, name), text),
    remove: (topicId: string, name = "") =>
      rm(join(folder, topicId, name), { recursive: true, force: true }),
    lend: (topicId: string, name: string) =>
      joined(files, `${topicId} ${name}`, async () => {
        const shown = await shownAs(topicId, name);
        await account.ask((cloud, secret) => cloud.lendFile(secret, topicId, shown));
      }),
    lendSoon(topicId: string, names: readonly string[]) {
      lending = lending.then(async () => {
        for (const name of names) {
          await files.lend(topicId, name).catch((error: unknown) => {
            if (!(error instanceof DaemonError)) console.error("A file wasn't lent", error);
          });
        }
      });
    },
  };
  return files;
}
