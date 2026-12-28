import { once } from "node:events";
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { connect } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Delivery } from "@porcelain/contracts";
import { z } from "zod";
import { run } from "../../run.ts";

export type Delivered = Pick<Delivery, "status" | "problem">;

const listSchema = z.array(z.object({ pid: z.int(), sessionId: z.string() }));
const sessionSchema = z.object({ messagingSocketPath: z.string(), status: z.string().optional() });

const timeout = 30_000;
const reactionTimeout = 3000;
const sessionsFolder = () =>
  join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "sessions");

async function openSession(sessionId: string, cwd: string) {
  const { stdout } = await run("claude", ["agents", "--json"], { cwd, timeout });
  const sessions = listSchema.parse(JSON.parse(stdout.toString("utf8")));
  return sessions.find((session) => session.sessionId === sessionId)?.pid;
}

const readSession = async (pid: number) =>
  sessionSchema.parse(JSON.parse(await readFile(join(sessionsFolder(), `${pid}.json`), "utf8")));

function nextStatus(pid: number, before: string | undefined) {
  const next = Promise.withResolvers<string | undefined>();
  const watcher = watch(sessionsFolder(), { signal: AbortSignal.timeout(reactionTimeout) });
  watcher.on("change", () => {
    readSession(pid).then(
      ({ status }) => status !== before && next.resolve(status),
      () => {},
    );
  });
  watcher.on("error", () => next.resolve(undefined));
  watcher.on("close", () => next.resolve(undefined));
  return next.promise.finally(() => watcher.close());
}

async function post(socket: string, text: string) {
  const inbox = connect(socket);
  inbox.setTimeout(timeout, () => inbox.destroy(new Error("The session's inbox didn't answer.")));
  await once(inbox, "connect");
  inbox.resume();
  inbox.end(`${JSON.stringify({ type: "user", message: { role: "user", content: text } })}\n`);
  await once(inbox, "close");
}

export async function deliverToClaude(
  sessionId: string,
  text: string,
  cwd: string,
): Promise<Delivered> {
  const pid = await openSession(sessionId, cwd);
  if (pid === undefined) {
    await run("claude", ["--bg", "--resume", sessionId, text], { cwd, timeout });
    return { status: "delivered" };
  }
  const { messagingSocketPath, status } = await readSession(pid);
  const reaction = nextStatus(pid, status);
  await post(messagingSocketPath, text);
  if ((await reaction) === "waiting") return { status: "failed", problem: "needs_approval" };
  return { status: status === "idle" ? "delivered" : "queued" };
}
