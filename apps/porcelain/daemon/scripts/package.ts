import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { bundle } from "../../../../tooling/release/desktop-build.ts";
import { nodeVersion, readme } from "./package-text.ts";

const { version } = parseArgs({
  options: { version: { type: "string", default: appVersion.version } },
}).values;
const exec = promisify(execFile);
const directory = join(import.meta.dirname, "..");
const dist = join(directory, "dist");
const contents = join(dist, "package");

await rm(dist, { recursive: true, force: true });
await mkdir(contents, { recursive: true });
await bundle({ directory }, contents, {
  files: ["cli"],
  format: "es",
  environment: "production",
});
await Promise.all([
  cp(join(directory, "src/migrations"), join(contents, "migrations"), { recursive: true }),
  copyFile(join(directory, "../../../LICENSE"), join(contents, "LICENSE")),
  writeFile(join(contents, "README.md"), readme),
  writeFile(
    join(contents, "package.json"),
    JSON.stringify(
      {
        name: "@fabiofiorita/porcelain",
        version,
        description: "Know what your agents changed before you merge it.",
        author: "Fábio Fiorita",
        license: "SEE LICENSE IN LICENSE",
        homepage: "https://porcelain.fabiofiorita.com",
        repository: {
          type: "git",
          url: "git+https://github.com/FabioFiorita/quintal.git",
          directory: "apps/porcelain/daemon",
        },
        type: "module",
        bin: { porcelain: "cli.mjs" },
        engines: { node: `>=${nodeVersion}` },
        publishConfig: { access: "public" },
      },
      null,
      2,
    ),
  ),
]);

const { stdout } = await exec("npm", ["pack", "--json", "--pack-destination", dist, contents]);
const [{ filename }] = JSON.parse(stdout) as [{ filename: string }];
const tarball = join(dist, filename);

const home = await mkdtemp(join(tmpdir(), "porcelain-package-"));
try {
  const env = { PATH: process.env.PATH, HOME: home };
  const offline = ["--offline", "--no-audit", "--no-fund"];
  await exec("npm", ["install", "--global", "--prefix", home, ...offline, tarball], { env });
  const porcelain = join(home, "bin", "porcelain");
  await exec(porcelain, ["guide"], { env, cwd: home });
  const daemon = spawn(porcelain, ["daemon", "start", "--port", "0"], {
    env: { ...env, PORCELAIN_DATA_DIR: join(home, "data") },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const started = once(daemon.stdout, "data").then(() => true);
  const isRunning = await Promise.race([started, once(daemon, "exit").then(() => false)]);
  daemon.kill();
  if (!isRunning) throw new Error("The packed daemon didn't start.");
} finally {
  await rm(home, { recursive: true, force: true });
}
console.log(`Packed and ran ${tarball}.`);
