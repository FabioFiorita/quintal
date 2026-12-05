import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { desktopDirectory } from "../scripts/build.ts";

test("only the test launcher picks a password store, so the app keeps the system keyring", async () => {
  const sources = await readdir(join(desktopDirectory, "src"), { recursive: true });
  const files = [
    join(desktopDirectory, "electron-builder.json"),
    join(desktopDirectory, "package.json"),
    ...sources.map((source) => join(desktopDirectory, "src", source)),
  ];
  const choosing: string[] = [];
  for (const file of files) {
    const text = await readFile(file, "utf8").catch(() => "");
    if (text.includes("password-store")) choosing.push(file);
  }
  expect(choosing).toEqual([]);
});
