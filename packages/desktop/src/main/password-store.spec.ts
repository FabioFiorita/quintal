import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";

test("only the test launcher picks a password store, so an app keeps the system keyring", async () => {
  const folder = import.meta.dirname;
  const sources = (await readdir(folder)).filter((file) => !file.endsWith(".spec.ts"));
  const choosing: string[] = [];
  for (const file of sources) {
    if ((await readFile(join(folder, file), "utf8")).includes("password-store"))
      choosing.push(file);
  }
  expect(choosing).toEqual([]);
});
