import { execFile } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";

const builds = {
  mac: {
    workflow: "mac-app.yml",
    inputs: ["-f", "product=porcelain"],
    artifact: "mac-app",
    file: "Porcelain-2.dmg",
  },
  phone: {
    workflow: "porcelain-phone.yml",
    inputs: [],
    artifact: "phone-app",
    file: "Porcelain-2.ipa",
  },
} as const;
type Build = keyof typeof builds;

interface Made {
  readonly commit: string;
  readonly at: string;
}
type AllMade = Partial<Record<Build, Made>>;

const exec = promisify(execFile);
const run = async (file: string, ...args: string[]) =>
  (await exec(file, args, { maxBuffer: 20_000_000 })).stdout.trim();

function manifest(address: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>items</key><array><dict>
  <key>assets</key><array><dict>
    <key>kind</key><string>software-package</string>
    <key>url</key><string>${address}/${builds.phone.file}</string>
  </dict></array>
  <key>metadata</key><dict>
    <key>bundle-identifier</key><string>com.fabiofiorita.porcelain.v2</string>
    <key>bundle-version</key><string>1</string>
    <key>kind</key><string>software</string>
    <key>title</key><string>Porcelain 2</string>
  </dict>
</dict></array></dict></plist>
`;
}

function installPage(address: string, made: AllMade) {
  const link = encodeURIComponent(`${address}/manifest.plist`);
  const card = (build: Build, name: string, action: string, href: string, note: string) => {
    const one = made[build];
    if (!one) return `<section><h2>${name}</h2><p>Not built yet.</p></section>`;
    return `<section><h2>${name}</h2><a href="${href}">${action}</a><p>${note}</p>
<small>Built ${one.at} from ${one.commit.slice(0, 9)}</small></section>`;
  };
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Install Porcelain 2</title>
<style>
:root { color-scheme: light dark; font: 17px/1.5 system-ui; }
body { max-width: 34rem; margin: 3rem auto; padding: 0 1.25rem; }
section { margin: 2rem 0; }
a { display: inline-block; padding: 0.7rem 1.25rem; border-radius: 0.6rem; background: #2c7a68; color: #fff; text-decoration: none; }
</style>
<h1>Install Porcelain 2</h1>
${card("phone", "iPhone and iPad", "Install", `itms-services://?action=download-manifest&amp;url=${link}`, "Open this page in Safari on the device. The app appears on the Home Screen.")}
${card("mac", "Mac", "Download", `${address}/${builds.mac.file}`, "Open the file and drag Porcelain 2 to Applications. The first Porcelain stays where it is.")}
</html>
`;
}

async function start({ workflow, inputs }: (typeof builds)[Build]) {
  const said = await run("gh", "workflow", "run", workflow, "--ref", "main", ...inputs);
  const [url, id] = /https:\S+\/runs\/(\d+)/.exec(said) ?? [];
  if (!url || !id) throw new Error(`GitHub didn't name the run it started for ${workflow}.`);
  return { url, id };
}

async function make(build: Build, folder: string, password: string): Promise<Made> {
  const { artifact, file } = builds[build];
  const { url, id } = await start(builds[build]);
  console.log(`${build}: ${url}`);
  await run("gh", "run", "watch", id, "--exit-status", "--interval", "30");
  const commit = await run("gh", "run", "view", id, "--json", "headSha", "--jq", ".headSha");
  const downloads = await mkdtemp(join(tmpdir(), "porcelain-app-"));
  try {
    await run("gh", "run", "download", id, "--name", artifact, "--dir", downloads);
    const [found] = await readdir(downloads);
    if (!found) throw new Error(`Run ${id} left no ${artifact}.`);
    const next = join(folder, `.${file}`);
    if (build === "mac") await copyFile(join(downloads, found), next);
    else {
      const key = ["-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-pass", `file:${password}`];
      await run("openssl", "enc", "-d", ...key, "-in", join(downloads, found), "-out", next);
    }
    await rename(next, join(folder, file));
  } finally {
    await rm(downloads, { recursive: true, force: true });
  }
  return { commit, at: new Date().toLocaleString("en-GB") };
}

async function main() {
  const { values } = parseArgs({
    options: {
      only: { type: "string" },
      folder: { type: "string" },
      address: { type: "string" },
      password: { type: "string" },
    },
  });
  const { folder, address, password, only } = values;
  if (!folder || !address || !password || (only && !(only in builds))) {
    throw new Error(
      "Usage: pnpm --filter @porcelain/mobile apps:owner --folder <served folder> --address <its https address> --password <file> [--only mac|phone]",
    );
  }
  await mkdir(folder, { recursive: true });
  const record = join(folder, "made.json");
  const made = JSON.parse(await readFile(record, "utf8").catch(() => "{}")) as AllMade;
  const wanted = (Object.keys(builds) as Build[]).filter((build) => !only || build === only);
  const results = await Promise.allSettled(
    wanted.map(async (build) => {
      made[build] = await make(build, folder, password);
      await writeFile(join(folder, "manifest.plist"), manifest(address));
      await writeFile(join(folder, "index.html"), installPage(address, made));
      await writeFile(record, JSON.stringify(made));
      console.log(`${build}: ready at ${address}`);
    }),
  );
  const failed = results.filter((result) => result.status === "rejected");
  if (failed.length) throw new Error(failed.map(({ reason }) => String(reason)).join("\n"));
}

if (import.meta.main) {
  await main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
