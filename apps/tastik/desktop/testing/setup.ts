import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { buildDesktop } from "../scripts/build.ts";
import { ensureElectron, sandboxMode, stateRoot, type SandboxMode } from "./launch.ts";

declare module "vitest" {
  interface ProvidedContext {
    desktopApp: string;
    electronSandboxMode: SandboxMode;
  }
}

export default async function setup(project: TestProject) {
  await ensureElectron();
  await mkdir(stateRoot, { recursive: true });
  const directory = await mkdtemp(join(stateRoot, "desktop-test-"));
  const app = join(directory, "app");
  await buildDesktop(app, { development: true });
  const sandbox = await sandboxMode(app);
  console.info(`Tastik desktop Electron tests: ${sandbox.mode}`);
  if (sandbox.reason) console.info(sandbox.reason);
  project.provide("desktopApp", app);
  project.provide("electronSandboxMode", sandbox.mode);
  return () => rm(directory, { recursive: true, force: true });
}
