import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { chooseApp } from "./choose-app.ts";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../..", import.meta.url));
const apps = { tastik: "Tastik", capshug: "Capshug" };

function skill(name: string, ...args: string[]) {
  return exec(process.execPath, [`.agents/skills/${name}/cli.ts`, ...args], { cwd: root });
}

test("--app picks the app and leaves the command's own arguments", () => {
  expect(chooseApp("verify-mobile", ["--app", "capshug", "start", "--run", "a"], apps)).toEqual({
    name: "capshug",
    app: "Capshug",
    args: ["start", "--run", "a"],
  });
  expect(chooseApp("verify-mobile", ["features", "--app=tastik"], apps)).toMatchObject({
    app: "Tastik",
    args: ["features"],
  });
});

test("a missing, empty, repeated or unknown --app names the apps to choose from", () => {
  expect(() => chooseApp("verify-mobile", ["features"], apps)).toThrow(
    "Choose the app to verify with --app <tastik|capshug>.",
  );
  expect(() => chooseApp("verify-mobile", ["--app", "--run", "a"], apps)).toThrow(
    "Name the app after --app: --app <tastik|capshug>.",
  );
  expect(() => chooseApp("verify-mobile", ["--app", "tastik", "--app=capshug"], apps)).toThrow(
    "Pass --app once.",
  );
  expect(() => chooseApp("verify-mobile", ["--app", "constructor"], apps)).toThrow(
    'verify-mobile has no app "constructor". Use --app <tastik|capshug>.',
  );
});

test("verify-mobile lists each app's own screens", async () => {
  const screens = async (app: string) =>
    (
      JSON.parse((await skill("verify-mobile", "--app", app, "features", "--json")).stdout) as {
        screens: string[];
      }
    ).screens;
  expect(await screens("tastik")).toContain("lists");
  expect(await screens("capshug")).toContain("medicines");
});

test("each surface skill refuses an app it doesn't know and names the ones it does", async () => {
  for (const [name, known] of [
    ["verify-mobile", "tastik|capshug"],
    ["verify-web", "tastik"],
    ["verify-site", "tastik|capshug"],
    ["verify-desktop", "tastik"],
  ]) {
    await expect(skill(name!, "--app", "nope", "features")).rejects.toMatchObject({
      code: 1,
      stderr: `${name} has no app "nope". Use --app <${known}>.\n`,
    });
  }
});

test("--server and --packaged still belong only to start", async () => {
  await expect(skill("verify-web", "--app", "tastik", "stop", "--server")).rejects.toMatchObject({
    code: 1,
    stderr: "Use --server only with start.\n",
  });
  for (const flag of ["--packaged", "--server"]) {
    await expect(skill("verify-desktop", "--app", "tastik", "status", flag)).rejects.toMatchObject({
      code: 1,
      stderr: "Use --packaged or --server only with start.\n",
    });
  }
});
