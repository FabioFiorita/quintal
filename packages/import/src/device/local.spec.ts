import { describe } from "vitest";
import { createLocalOldAppData } from "./local.ts";
import { testOldAppData } from "./testing.ts";

describe("old app data from a fixture", () => {
  testOldAppData(({ files, settings, unreadable }) => {
    const fixture = {
      files: Object.fromEntries(files.map(({ name, tables }) => [name, tables])),
      settings,
      unreadable,
    };
    return createLocalOldAppData(fixture).data;
  });
});
