import { sandboxesOnThread } from "@quintal/api/sandbox/on-thread";
import { buildDesktop } from "../scripts/build.ts";
import { testSetup } from "./launch.ts";

export default async function setup(project: Parameters<ReturnType<typeof testSetup>>[0]) {
  const server = await sandboxesOnThread(
    new URL("../../client/development/server.ts", import.meta.url).href,
  );
  project.provide("sampleServer", server);
  return testSetup((directory) => buildDesktop(directory, server))(project);
}

declare module "vitest" {
  interface ProvidedContext {
    sampleServer: string;
  }
}
