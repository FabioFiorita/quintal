import { execFile, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import { offlinePostHog } from "../../../../tooling/verify/offline-posthog.ts";
import { developerIdTeam } from "./package.ts";

const exec = promisify(execFile);
const debuggingPort = 9339;
const windowWaitMs = 60_000;

async function run(command: string, args: readonly string[]) {
  const { stdout, stderr } = await exec(command, args, { timeout: 120_000 });
  return `${stdout}${stderr}`;
}

export function signatureProblem(details: string) {
  return details.includes("Authority=Developer ID Application:") &&
    details.includes(`TeamIdentifier=${developerIdTeam}`)
    ? undefined
    : `The app isn't signed with the Developer ID Application certificate of team ${developerIdTeam}, so macOS won't open it. codesign said:\n${details}`;
}

export function gatekeeperProblem(assessment: string) {
  return /accepted/.test(assessment) && /source=Notarized Developer ID/.test(assessment)
    ? undefined
    : `Gatekeeper doesn't accept the app as notarized Developer ID software, so a downloaded copy won't open. spctl said:\n${assessment}`;
}

export function windowOpened(targets: readonly { type: string; url: string }[]) {
  return targets.some((target) => target.type === "page" && target.url.startsWith("tastik://app/"));
}

async function opens(executable: string) {
  const app = spawn(executable, [`--remote-debugging-port=${debuggingPort}`, offlinePostHog], {
    stdio: "inherit",
  });
  const exited = new Promise<string>((resolve) => {
    app.once("error", (error) => resolve(error.message));
    app.once("exit", (code, signal) => resolve(String(code ?? signal)));
  });
  try {
    const deadline = Date.now() + windowWaitMs;
    while (Date.now() < deadline) {
      const ended = await Promise.race([exited, wait(500, undefined)]);
      if (ended !== undefined) throw new Error(`Tastik quit while opening (${ended}).`);
      const targets = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`)
        .then((answer) => answer.json() as Promise<{ type: string; url: string }[]>)
        .catch(() => []);
      if (windowOpened(targets)) return;
    }
    throw new Error(`Tastik didn't open its window within ${windowWaitMs / 1000} seconds.`);
  } finally {
    app.kill();
    await Promise.race([exited, wait(10_000)]);
  }
}

async function detach(mount: string) {
  for (const force of [false, false, true]) {
    const done = await exec("hdiutil", ["detach", mount, ...(force ? ["-force"] : [])]).then(
      () => true,
      () => false,
    );
    if (done) return;
    await wait(1_000);
  }
  throw new Error(`Couldn't detach the disk image at ${mount}.`);
}

async function checkRelease(image: string) {
  if (process.platform !== "darwin") {
    throw new Error("check:release runs only on macOS: it uses codesign, stapler and Gatekeeper.");
  }
  const mount = await mkdtemp(join(tmpdir(), "tastik-image-"));
  await run("hdiutil", ["attach", "-readonly", "-nobrowse", "-mountpoint", mount, image]);
  try {
    const app = join(mount, "Tastik.app");
    await run("codesign", ["--verify", "--deep", "--strict", "--verbose=2", app]);
    const signed = signatureProblem(await run("codesign", ["--display", "--verbose=2", app]));
    if (signed) throw new Error(signed);
    await run("xcrun", ["stapler", "validate", app]);
    const accepted = gatekeeperProblem(
      await run("spctl", ["--assess", "--type", "execute", "--verbose=2", app]),
    );
    if (accepted) throw new Error(accepted);
    await opens(join(app, "Contents/MacOS/Tastik"));
  } finally {
    await detach(mount);
    await rm(mount, { recursive: true, force: true });
  }
  console.log(`${image}: signed, notarized, accepted by Gatekeeper, and opens.`);
}

if (import.meta.main) {
  const [image] = process.argv.slice(2);
  if (!image)
    throw new Error(
      "Pass the DMG to check: pnpm check:release dist/packages/Tastik-<version>-arm64.dmg",
    );
  await checkRelease(image);
}
