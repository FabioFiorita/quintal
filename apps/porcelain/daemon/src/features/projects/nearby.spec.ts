import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { nearbyRepositoriesSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { temporaryFolder, testDaemon } from "../../testing.ts";

test("offers the home folder's repositories, and never what is hidden, installed or already added", async () => {
  const home = temporaryFolder();
  const paths = ["code/tides", "code/maps", ".porcelain/copy", "code/app/node_modules/tool"];
  for (const path of [...paths, "code/tides/vendor/inner"]) {
    mkdirSync(join(home, path), { recursive: true });
    execFileSync("git", ["init", "--quiet", "--initial-branch=main"], { cwd: join(home, path) });
  }
  const { call } = testDaemon({ machine: { name: "Studio", home } });
  const offered = async () => {
    const answer = await (await call("GET", "/repositories")).json();
    return nearbyRepositoriesSchema.parse(answer).repositories.map(({ place }) => place);
  };
  expect((await offered()).sort()).toEqual(["~/code/maps", "~/code/tides"]);
  await call("POST", "/projects", { name: "Maps", repoPath: join(home, "code/maps") });
  expect(await offered()).toEqual(["~/code/tides"]);
});
