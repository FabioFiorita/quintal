import { readdir, readFile } from "node:fs/promises";
import { URL } from "node:url";

export async function readMigrations(): Promise<string[]> {
  const directory = new URL("../migrations/", import.meta.url);
  const files = (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
  return Promise.all(files.map((file) => readFile(new URL(file, directory), "utf8")));
}
