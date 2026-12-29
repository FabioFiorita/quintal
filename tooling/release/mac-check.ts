import { execFile, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import { offlinePostHog } from "../verify/offline-posthog.ts";
import { developerIdTeam } from "./mac-signing.ts";

const exec = promisify(execFile);
export interface MacApp {
  /** The app's name in Finder, as in Tastik.app. */
  readonly name: string;
  /** What the disk image's file name starts with. */
  readonly image: string;
  /** The link scheme the window loads the app from, as in tastik://app/. */
  readonly scheme: string;
}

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

interface DebugTarget {
  readonly type: string;
  readonly url: string;
  readonly webSocketDebuggerUrl?: string;
}

function appWindow(targets: readonly DebugTarget[], scheme: string) {
  return targets.find(
    (target) => target.type === "page" && target.url.startsWith(`${scheme}://app/`),
  );
}

const showsContent = `document.readyState === "complete" && (document.getElementById("root")?.childElementCount ?? 0) > 0`;

async function evaluate(socketUrl: string, expression: string) {
  const socket = new WebSocket(socketUrl);
  try {
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve);
      socket.addEventListener("error", () => reject(new Error(`Couldn't reach ${socketUrl}.`)));
    });
    const answer = new Promise<unknown>((resolve) => {
      socket.addEventListener("message", (event) => {
        const message = JSON.parse(String(event.data)) as {
          id?: number;
          result?: { result?: { value?: unknown } };
        };
        if (message.id === 1) resolve(message.result?.result?.value);
      });
    });
    socket.send(
      JSON.stringify({
        id: 1,
        method: "Runtime.evaluate",
        params: { expression, returnByValue: true },
      }),
    );
    return await Promise.race([answer, wait(5_000, undefined)]);
  } finally {
    socket.close();
  }
}

async function opens({ name, scheme }: MacApp, executable: string, args: readonly string[] = []) {
  const app = spawn(
    executable,
    [...args, `--remote-debugging-port=${debuggingPort}`, offlinePostHog],
    { stdio: "inherit" },
  );
  const exited = new Promise<string>((resolve) => {
    app.once("error", (error) => resolve(error.message));
    app.once("exit", (code, signal) => resolve(String(code ?? signal)));
  });
  try {
    const deadline = Date.now() + windowWaitMs;
    while (Date.now() < deadline) {
      const ended = await Promise.race([exited, wait(500, undefined)]);
      if (ended !== undefined) throw new Error(`${name} quit while opening (${ended}).`);
      const targets = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`)
        .then((answer) => answer.json() as Promise<DebugTarget[]>)
        .catch(() => []);
      const socket = appWindow(targets, scheme)?.webSocketDebuggerUrl;
      if (socket && (await evaluate(socket, showsContent).catch(() => false)) === true) return;
    }
    throw new Error(
      `${name}'s window didn't show its content within ${windowWaitMs / 1000} seconds.`,
    );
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

export async function checkRelease(product: MacApp, image: string | undefined) {
  if (!image)
    throw new Error(
      `Pass the DMG to check, such as dist/packages/${product.image}-<version>-arm64.dmg.`,
    );
  if (process.platform !== "darwin") {
    throw new Error("check:release runs only on macOS: it uses codesign, stapler and Gatekeeper.");
  }
  const mount = await mkdtemp(join(tmpdir(), "mac-image-"));
  await run("hdiutil", ["attach", "-readonly", "-nobrowse", "-mountpoint", mount, image]);
  try {
    const app = join(mount, `${product.name}.app`);
    const version = (
      await run("plutil", [
        "-extract",
        "CFBundleShortVersionString",
        "raw",
        join(app, "Contents/Info.plist"),
      ])
    ).trim();
    if (!image.endsWith(`${product.image}-${version}-arm64.dmg`))
      throw new Error(`The signed app version ${version} does not match ${image}.`);
    await run("codesign", ["--verify", "--deep", "--strict", "--verbose=2", app]);
    const signed = signatureProblem(await run("codesign", ["--display", "--verbose=2", app]));
    if (signed) throw new Error(signed);
    await run("xcrun", ["stapler", "validate", app]);
    const accepted = gatekeeperProblem(
      await run("spctl", ["--assess", "--type", "execute", "--verbose=2", app]),
    );
    if (accepted) throw new Error(accepted);
    await opens(product, join(app, "Contents/MacOS", product.name));
  } finally {
    await detach(mount);
    await rm(mount, { recursive: true, force: true });
  }
  console.log(`${image}: signed, notarized, accepted by Gatekeeper, and opens.`);
}
