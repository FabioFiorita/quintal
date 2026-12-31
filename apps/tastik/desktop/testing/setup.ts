import { sandboxesOnThread } from "@quintal/api/sandbox/on-thread";
import { testSetup } from "./launch.ts";

export default async function setup(project: Parameters<ReturnType<typeof testSetup>>[0]) {
  const server = await sandboxesOnThread(
    new URL("../../client/development/server.ts", import.meta.url).href,
  );
  project.provide("sampleServer", server);
  return testSetup(server)(project);
}

declare module "vitest" {
  interface ProvidedContext {
    sampleServer: string;
  }
}
