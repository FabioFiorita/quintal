import { execFile } from "node:child_process";
import { copyFile, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";

const exec = promisify(execFile);
export const desktopDirectory = resolve(import.meta.dirname, "..");
const root = resolve(desktopDirectory, "../../..");

export async function buildDesktop(
  directory: string,
  { development = false, dialogFixture = false } = {},
) {
  if (dialogFixture && !development)
    throw new Error("The dialog fixture requires a development build.");

  await mkdir(directory, { recursive: true });
  const renderer = join(directory, "renderer");
  await exec(
    "pnpm",
    [
      "--filter",
      "@hello/web",
      "build",
      "--outDir",
      renderer,
      "--emptyOutDir",
      ...(development ? ["--mode", "desktop-development"] : []),
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: "production",
        VITE_HELLO_CLIENT: "real",
        ...(development ? { VITE_POSTHOG_KEY: "" } : {}),
      },
    },
  );

  for (const file of ["api.mjs", "main.mjs", "preload.cjs"]) {
    await copyFile(join(desktopDirectory, "src", file), join(directory, file));
  }
  const testEntry = join(directory, "dialog.mjs");
  if (dialogFixture) await copyFile(join(desktopDirectory, "testing/dialog.mjs"), testEntry);
  else await rm(testEntry, { force: true });

  await writeFile(
    join(directory, "package.json"),
    JSON.stringify({
      name: "hello",
      development,
      type: "module",
      main: dialogFixture ? "dialog.mjs" : "main.mjs",
    }),
  );
  const modules = join(directory, "node_modules");
  await symlink(join(desktopDirectory, "node_modules"), modules, "dir").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "EEXIST") throw error;
    },
  );
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: { development: { type: "boolean" } },
  });
  await buildDesktop(join(desktopDirectory, "dist/app"), values);
  console.log("Built Hello desktop in dist/app.");
}
