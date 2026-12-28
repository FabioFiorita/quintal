import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { buildDesktop } from "../scripts/build.ts";
import { ensureElectron, newProfile, sandboxMode, type SandboxMode } from "./launch.ts";

declare module "vitest" {
  interface ProvidedContext {
    desktopApp: string;
    electronSandboxMode: SandboxMode;
  }
}

export default async function setup(project: TestProject) {
  await ensureElectron();
  const directory = await newProfile();
  const app = join(directory, "app");
  await buildDesktop(app);
  const sandbox = await sandboxMode(app);
  console.info(`Porcelain desktop tests: ${sandbox.mode}`);
  project.provide("desktopApp", app);
  project.provide("electronSandboxMode", sandbox.mode);
  return () => rm(directory, { recursive: true, force: true });
}
