import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isAbsent } from "./git/paths.ts";

export class SetupError extends Error {
  override name = "SetupError";
}

const defaultPort = "4920";

export function dataDirFor(chosen: string | undefined) {
  const dataDir = resolve(chosen || join(homedir(), ".porcelain-v2"));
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

export function tokenIn(dataDir: string) {
  const file = join(dataDir, "daemon.token");
  if (readIfPresent(file) === undefined) {
    writeFileSync(file, `${randomBytes(32).toString("base64url")}\n`, { flag: "wx", mode: 0o600 });
  }
  chmodSync(file, 0o600);
  const token = readIfPresent(file);
  if (!token) throw new SetupError(`${file} is empty. Delete it to get a new token.`);
  return token;
}

export const addressFile = (dataDir: string) => join(dataDir, "daemon.url");

export function rememberAddress(dataDir: string, url: string) {
  writeFileSync(addressFile(dataDir), `${url}\n`);
}

export const addressIn = (dataDir: string) => readIfPresent(addressFile(dataDir));

export function addressOf(dataDir: string) {
  return (
    process.env.PORCELAIN_URL ??
    addressIn(dataDir) ??
    `http://127.0.0.1:${process.env.PORCELAIN_PORT ?? defaultPort}`
  );
}

export const connectUrl = (url: string, token: string) => `${url}/#token=${token}`;

export function listenOptions({ host, port }: { host?: string; port?: string }) {
  const chosen = port ?? process.env.PORCELAIN_PORT ?? defaultPort;
  if (!/^\d{1,5}$/.test(chosen)) throw new SetupError(`${chosen} isn't a port.`);
  return { hostname: host ?? process.env.PORCELAIN_HOST ?? "127.0.0.1", port: Number(chosen) };
}

const builtWebApp = new URL("../../web/dist", import.meta.url);

export const webAppFolder = () => process.env.PORCELAIN_WEB_DIR ?? fileURLToPath(builtWebApp);

const plain = /^[\w./:=@%+-]+$/;
const quoted = (word: string) =>
  plain.test(word) ? word : `'${word.replaceAll("'", String.raw`'\''`)}'`;

export function cliCommand(dataDir: string) {
  const cli = fileURLToPath(new URL("cli.ts", import.meta.url));
  if (!existsSync(cli)) return "porcelain";
  const words = [process.execPath, "--disable-warning=ExperimentalWarning", cli].map(quoted);
  const own = dataDir === dataDirFor(undefined);
  return [...(own ? [] : [`PORCELAIN_DATA_DIR=${quoted(dataDir)}`]), ...words].join(" ");
}

export function cloudOptions() {
  const { PORCELAIN_CLOUD_URL: url, PORCELAIN_CLOUD_TOKEN: token } = process.env;
  return url && token ? { url, token } : null;
}
