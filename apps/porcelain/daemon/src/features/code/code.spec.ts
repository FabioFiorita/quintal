import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileSchema, projectTreeSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";

async function project() {
  const repository = testRepository();
  const { call, review } = testDaemon();
  const { projectId } = await review(repository.root);
  const at = `/projects/${projectId}`;
  const paths = async () =>
    projectTreeSchema.parse(await (await call("GET", `${at}/tree`)).json()).paths;
  const file = (path: string) => call("GET", `${at}/file?${new URLSearchParams({ path })}`);
  return { ...repository, paths, file };
}

test("every file of the project opens as it is on the computer now", async () => {
  const { write, paths, file } = await project();
  write("docs/notes.md", "Changed, not committed\n");
  write("src/new.ts", "export {};\n");
  expect(await paths()).toEqual(["docs/notes.md", "src/new.ts", "src/retry.ts"]);
  const opened = fileSchema.parse(await (await file("docs/notes.md")).json());
  expect(opened.content).toBe("Changed, not committed\n");
  expect((await file("src/new.ts")).status).toBe(200);
});

test("what Git ignores isn't listed and can't be read, and a tracked file is", async () => {
  const { root, git, write, commit, paths, file } = await project();
  commit("Ignore the secrets", { ".gitignore": ".env*\nbuild/\n" });
  write(".env", "KEY=secret\n");
  write("build/keys/token.txt", "secret\n");
  write(".env.example", "KEY=\n");
  git("add", "--force", ".env.example");
  symlinkSync(".env", join(root, "way-in.txt"));
  symlinkSync("build", join(root, "way-around"));
  expect(await paths()).toEqual([
    ".env.example",
    ".gitignore",
    "docs/notes.md",
    "src/retry.ts",
    "way-around",
    "way-in.txt",
  ]);
  const hidden = [".env", "./.env", ".ENV", "src/../.env", "build/keys/token.txt"];
  for (const path of [...hidden, "way-around/keys/token.txt", "../outside.txt", ".git/config"]) {
    const refused = await file(path);
    expect(refused.status, path).toBe(404);
    expect(await refused.json(), path).toEqual({ error: "not_found" });
  }
  expect(await (await file("way-in.txt")).json()).toMatchObject({ content: ".env" });
  expect(await (await file(".env.example")).json()).toMatchObject({ content: "KEY=\n" });
});
