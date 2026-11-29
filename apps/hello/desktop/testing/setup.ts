import type { TestProject } from "vitest/node";
import { probeSandbox, type SandboxMode } from "./launch.ts";

declare module "vitest" {
  interface ProvidedContext {
    electronSandboxMode: SandboxMode;
  }
}

export default async function setup(project: TestProject) {
  const probe = await probeSandbox();
  const mode = probe.supported ? "sandboxed" : "unsandboxed";
  console.info(`Hello desktop Electron tests: ${mode}`);
  if (!probe.supported) console.info(probe.reason);
  project.provide("electronSandboxMode", mode);
}
