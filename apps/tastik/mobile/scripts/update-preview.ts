import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { build } = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8")) as {
  build: { preview: { env: Record<string, string>; channel: string } };
};

const result = spawnSync(
  "eas",
  [
    "update",
    "--channel",
    build.preview.channel,
    "--environment",
    "preview",
    "--platform",
    "ios",
    "--non-interactive",
    ...process.argv.slice(2),
  ],
  {
    cwd: new URL("../", import.meta.url),
    stdio: "inherit",
    env: { ...process.env, ...build.preview.env, NODE_ENV: "production" },
  },
);
process.exitCode = result.status ?? 1;
