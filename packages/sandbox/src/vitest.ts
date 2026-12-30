import type { ProvidedContext } from "vitest";
import { sandboxesOnThread } from "./on-thread.ts";

declare module "vitest" {
  interface ProvidedContext {
    sandboxes: string;
  }
}

interface Project {
  provide<Key extends keyof ProvidedContext>(key: Key, value: ProvidedContext[Key]): void;
}

export function testSandboxes(file: string) {
  return async (project: Project) => {
    project.provide("sandboxes", await sandboxesOnThread(file));
  };
}
