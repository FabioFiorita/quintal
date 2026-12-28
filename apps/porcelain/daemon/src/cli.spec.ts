import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { changesSchema, topicSchema } from "@porcelain/contracts";
import { expect, onTestFinished, test } from "vitest";
import { tokenIn } from "./config.ts";
import { temporaryFolder, testRepository } from "./testing.ts";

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

test("resetting a review leaves no file marked, committed or not", async () => {
  const dataDir = temporaryFolder();
  const { root, write } = testRepository();
  write("docs/new.md", "one\n");
  const daemon = porcelain(dataDir, "daemon", "start", "--port", "0");
  await once(daemon.child.stdout, "data");
  const { url } = JSON.parse(daemon.printed.text) as { url: string };
  const run = async (...args: string[]): Promise<unknown> => {
    const { child, printed } = porcelain(dataDir, ...args);
    await once(child, "close");
    return JSON.parse(printed.text);
  };
  await run("project", "add", "Harbor", root);
  const topic = [
    "--project",
    "Harbor",
    "--slug",
    "limit",
    "--title",
    "Limit",
    "--branch",
    "feature",
    "--base",
    "main",
  ];
  const { id } = topicSchema.parse(await run("topic", "upsert", ...topic));
  const headers = {
    authorization: `Bearer ${tokenIn(dataDir)}`,
    "content-type": "application/json",
  };
  const at = `${url}/api/topics/${id}/changes`;
  const read = async (scope: string) => {
    const answer = await fetch(`${at}?scope=${scope}`, { headers });
    return changesSchema.parse(await answer.json()).files;
  };
  for (const scope of ["topic", "working"]) {
    const files = (await read(scope)).map(({ path, fingerprint }) => ({ path, fingerprint }));
    const body = JSON.stringify({ scope, reviewed: true, files });
    await fetch(`${at}/reviewed`, { method: "PUT", headers, body });
  }
  const marked = async () =>
    [...(await read("topic")), ...(await read("working"))].filter(({ reviewed }) => reviewed);
  expect(await marked()).toHaveLength(3);
  expect(await run("reviews", "reset", "--topic", "limit")).toEqual({ reset: 3 });
  expect(await marked()).toEqual([]);
});
