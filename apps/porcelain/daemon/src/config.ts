import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { accountServers } from "@porcelain/contracts";
import { isAbsent } from "./git/paths.ts";

export class SetupError extends Error {
  override name = "SetupError";
}

const homes = {
  production: { folder: ".porcelain-v2", port: "4920" },
  development: { folder: ".porcelain-v2-dev", port: "4921" },
} as const;

const builtFor = process.env.APP_ENVIRONMENT === "production" ? "production" : "development";

export const accountOrigin = () =>
  new URL(process.env.PORCELAIN_ACCOUNT_URL ?? accountServers[builtFor]).origin;

export const environmentOf = (server: string) =>
  server === accountServers.development ? "development" : "production";

export const portFor = (server: string) => homes[environmentOf(server)].port;

export function dataDirFor(chosen: string | undefined, server = accountOrigin()) {
  const dataDir = resolve(chosen || join(homedir(), homes[environmentOf(server)].folder));
  if (`${dataDir}${sep}`.startsWith(join(homedir(), ".porcelain", sep))) {
    throw new SetupError("~/.porcelain belongs to the first Porcelain. Choose another folder.");
  }
  return dataDir;
}

export function openDataDir(chosen: string | undefined) {
  const dataDir = dataDirFor(chosen);
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  return dataDir;
}

function readIfPresent(file: string) {
  try {
    return readFileSync(file, "utf8").trim();
  } catch (error) {
    if (isAbsent(error)) return undefined;
    throw error;
  }
}

function secretIn(file: string, make: () => string) {
  if (readIfPresent(file) === undefined) {
    writeFileSync(file, `${make()}\n`, { flag: "wx", mode: 0o600 });
  }
  chmodSync(file, 0o600);
  const kept = readIfPresent(file);
  if (!kept) throw new SetupError(`${file} is empty. Delete it to get a new one.`);
  return kept;
}

export const tokenIn = (dataDir: string) =>
  secretIn(join(dataDir, "daemon.token"), () => randomBytes(32).toString("base64url"));

export const machineIdIn = (dataDir: string) => secretIn(join(dataDir, "machine.id"), randomUUID);

export const addressFile = (dataDir: string) => join(dataDir, "daemon.url");

export function rememberAddress(dataDir: string, url: string) {
  writeFileSync(addressFile(dataDir), `${url}\n`);
}

export const addressIn = (dataDir: string) => readIfPresent(addressFile(dataDir));

export function addressOf(dataDir: string) {
  return (
    process.env.PORCELAIN_URL ??
    addressIn(dataDir) ??
    `http://127.0.0.1:${process.env.PORCELAIN_PORT ?? portFor(accountOrigin())}`
  );
}

export function listenOptions({ host, port }: { host?: string; port?: string }) {
  const chosen = port ?? process.env.PORCELAIN_PORT ?? portFor(accountOrigin());
  if (!/^\d{1,5}$/.test(chosen)) throw new SetupError(`${chosen} isn't a port.`);
  return { hostname: host ?? process.env.PORCELAIN_HOST ?? "127.0.0.1", port: Number(chosen) };
}

const plain = /^[\w./:=@%+-]+$/;
const quoted = (word: string) =>
  plain.test(word) ? word : `'${word.replaceAll("'", String.raw`'\''`)}'`;

export const quietly = "--disable-warning=ExperimentalWarning";

export function cliProgram() {
  const beside = (file: string) => fileURLToPath(new URL(file, import.meta.url));
  const cli = ["cli.ts", "cli.mjs"].map(beside).find((file) => existsSync(file));
  if (!cli) throw new SetupError("Porcelain's own command is missing. Install it again.");
  return [process.execPath, quietly, cli];
}

const launcherIn = (dataDir: string) => join(dataDir, "porcelain");

function fromHome(file: string) {
  const inHome = relative(homedir(), file);
  return plain.test(inHome) && !inHome.startsWith("..") ? `~/${inHome}` : quoted(file);
}

function wholeCommand(dataDir: string) {
  const variables = [
    ...(process.versions.electron ? ["ELECTRON_RUN_AS_NODE=1"] : []),
    `PORCELAIN_DATA_DIR=${quoted(dataDir)}`,
  ];
  return ["env", ...variables, ...cliProgram().map(quoted)].join(" ");
}

export function writeLauncher(dataDir: string) {
  const file = launcherIn(dataDir);
  writeFileSync(file, `#!/bin/sh\nexec ${wholeCommand(dataDir)} "$@"\n`);
  chmodSync(file, 0o755);
  return fromHome(file);
}

export function commandFor(dataDir: string) {
  const file = launcherIn(dataDir);
  return existsSync(file) ? fromHome(file) : wholeCommand(dataDir);
}
