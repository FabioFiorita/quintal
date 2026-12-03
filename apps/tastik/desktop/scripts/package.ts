import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { buildDesktop, desktopDirectory, refuseInMemoryClient } from "./build.ts";

const exec = promisify(execFile);
const { values } = parseArgs({
  options: {
    mac: { type: "boolean" },
    linux: { type: "boolean" },
    server: { type: "string", default: "development" },
  },
});
const targets = [
  ...(values.linux || !values.mac ? ["--linux"] : []),
  ...(values.mac ? ["--mac"] : []),
];

const electron = JSON.parse(
  await readFile(join(desktopDirectory, "node_modules/electron/package.json"), "utf8"),
) as { version: string };

const server = values.server;
if (server !== "development" && server !== "production") {
  throw new Error(`--server takes development or production, not ${server}.`);
}
await buildDesktop(join(desktopDirectory, "dist/app"), server);
await refuseInMemoryClient(join(desktopDirectory, "dist/app"));
const { stdout, stderr } = await exec(
  join(desktopDirectory, "node_modules/.bin/electron-builder"),
  [
    ...targets,
    "--publish",
    "never",
    "--config",
    "electron-builder.json",
    `--config.electronVersion=${electron.version}`,
  ],
  { cwd: desktopDirectory, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" } },
);
console.log(stdout, stderr);
console.log("Packaged Tastik desktop in dist/packages.");
