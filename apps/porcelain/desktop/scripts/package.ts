import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { buildDesktop, desktopDirectory } from "./build.ts";

const { values } = parseArgs({ options: { mac: { type: "boolean" } } });

const electron = JSON.parse(
  await readFile(join(desktopDirectory, "node_modules/electron/package.json"), "utf8"),
) as { version: string };

await buildDesktop(join(desktopDirectory, "dist/app"));
const { stdout } = await promisify(execFile)(
  join(desktopDirectory, "node_modules/.bin/electron-builder"),
  [
    values.mac ? "--mac" : "--linux",
    "--publish=never",
    "--config=electron-builder.json",
    `--config.electronVersion=${electron.version}`,
  ],
  { cwd: desktopDirectory, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" } },
);
console.log(stdout);
