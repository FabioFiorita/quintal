import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { expect, onTestFinished, test } from "vitest";
import { tokenIn } from "./config.ts";
import { temporaryFolder } from "./testing.ts";

const cli = fileURLToPath(new URL("cli.ts", import.meta.url));

function porcelain(dataDir: string, ...args: string[]) {
  const child = spawn(process.execPath, [cli, ...args], {
    env: { ...process.env, PORCELAIN_DATA_DIR: dataDir },
    stdio: ["ignore", "pipe", "pipe"],
  });
  onTestFinished(() => void child.kill());
  const printed = { text: "" };
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (text: string) => void (printed.text += text));
  }
  return { child, printed };
}

test("starting prints where it answers, and only the token command writes the token out", async () => {
  const dataDir = temporaryFolder();
  const token = tokenIn(dataDir);
  const daemon = porcelain(dataDir, "daemon", "start", "--port", "0");
  await once(daemon.child.stdout, "data");
  const { url, ...started } = JSON.parse(daemon.printed.text) as { url: string };
  expect(started).toEqual({
    status: "running",
    host: "127.0.0.1",
    port: Number(new URL(url).port),
    dataDir,
  });
  const headers = { authorization: `Bearer ${token}` };
  expect((await fetch(`${url}/api/projects`, { headers })).status).toBe(200);
  const asked = porcelain(dataDir, "token");
  await once(asked.child, "close");
  expect(asked.printed.text).toContain(`${url}/#token=${token}`);
  const phone = porcelain(dataDir, "phone");
  await once(phone.child, "close");
  expect(phone.printed.text).toContain("▄");
  expect(phone.printed.text).toContain("Only this machine can open this address");
  expect(phone.printed.text).not.toContain(token);
  daemon.child.kill();
  await once(daemon.child, "close");
  expect(daemon.printed.text).not.toContain(token);
});
