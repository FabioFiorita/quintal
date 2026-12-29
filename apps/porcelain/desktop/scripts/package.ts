import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { type Env, withNotarization } from "../../../../tooling/release/mac-signing.ts";
import { buildDesktop, desktopDirectory } from "./build.ts";

const { values } = parseArgs({
  options: {
    mac: { type: "boolean" },
    notarize: { type: "boolean" },
    version: { type: "string" },
  },
});

const electron = JSON.parse(
  await readFile(join(desktopDirectory, "node_modules/electron/package.json"), "utf8"),
) as { version: string };

await buildDesktop(join(desktopDirectory, "dist/app"), values.version);

async function run({ args, env }: { args: string[]; env: Env }) {
  const { stdout } = await promisify(execFile)(
    join(desktopDirectory, "node_modules/.bin/electron-builder"),
    [
      values.mac || values.notarize ? "--mac" : "--linux",
      "--publish=never",
      "--config=electron-builder.json",
      `--config.electronVersion=${electron.version}`,
      ...args,
    ],
    { cwd: desktopDirectory, env: { ...env, CSC_IDENTITY_AUTO_DISCOVERY: "false" } },
  );
  console.log(stdout);
}

await (values.notarize ? withNotarization("porcelain", run) : run({ args: [], env: process.env }));
