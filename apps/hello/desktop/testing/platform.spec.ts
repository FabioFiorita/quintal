import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { testPlatformExport } from "@hello/web/platform/testing";
import { afterAll, beforeAll, inject } from "vitest";
import { VerifyHelloServer } from "../../../../.agents/skills/verify-hello-server/server.ts";
import { buildDesktop, desktopDirectory } from "../scripts/build.ts";
import { electronLaunch, runElectron } from "./launch.ts";

let directory: string | undefined;
let packageDirectory: string;
let worker: VerifyHelloServer | undefined;
let workerUrl: string;
const sandbox = inject("electronSandboxMode");

beforeAll(async () => {
  const root = join(desktopDirectory, ".verify");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(join(root, "platform-"));
  packageDirectory = join(directory, "app");
  await buildDesktop(packageDirectory, { development: true, dialogFixture: true });
  worker = new VerifyHelloServer(join(directory, "worker"));
  workerUrl = (await worker.start("default")).url;
});

afterAll(async () => {
  await worker?.stop("default");
  if (directory) await rm(directory, { recursive: true, force: true });
});

testPlatformExport((pick) => {
  const runDirectory = join(packageDirectory, pick);
  const location = join(runDirectory, "greetings.json");
  return {
    bridge: {
      async exportGreetings(greetings) {
        const launch = await electronLaunch(runDirectory, packageDirectory, sandbox, [], {
          HELLO_DESKTOP_WORKER_URL: workerUrl,
          HELLO_DESKTOP_SAVE_PATH: pick === "file" ? location : undefined,
          HELLO_DESKTOP_BRIDGE_INPUT: JSON.stringify(greetings),
        });
        const { stdout } = await runElectron(launch, 4_500);
        const result = stdout.match(/^HELLO_EXPORT_RESULT=(.+)$/m);
        if (!result) throw new Error("Electron did not report the preload bridge result.");
        return JSON.parse(result[1]);
      },
    },
    location,
    read: () =>
      readFile(location, "utf8").catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
        return undefined;
      }),
  };
});
