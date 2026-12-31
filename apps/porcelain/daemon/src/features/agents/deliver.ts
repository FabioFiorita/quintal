import type { AgentTarget, ClaudeAccount } from "@porcelain/contracts";
import { run, RunError } from "../../run.ts";
import { deliverToClaude, type Delivered } from "./claude.ts";

export type Deliver = (
  target: AgentTarget,
  text: string,
  cwd: string,
  account: ClaudeAccount | null,
) => Promise<Delivered>;

type Send = (
  threadId: string,
  text: string,
  cwd: string,
  account: ClaudeAccount | null,
) => Promise<Delivered>;

const timeout = 30_000;
const orca = process.platform === "linux" ? "orca-ide" : "orca";

const sendToT3: Send = async (threadId, text, cwd) => {
  await run("t3", ["thread", "send", threadId, "-"], { cwd, timeout, input: text });
  return { status: "delivered" };
};

const sendToCodex: Send = async (threadId, text, cwd) => {
  await run("codex", ["app-server", "daemon", "start"], { cwd, timeout }).catch((error: unknown) =>
    console.error("Codex's own daemon didn't start", error),
  );
  const args = ["queue", "--thread", threadId, `--message=${text}`, "--resume"];
  const { stderr } = await run("codex", args, { cwd, timeout });
  return { status: stderr.includes("could not resume") ? "queued" : "delivered" };
};

const sendToOrca: Send = async (threadId, text, cwd) => {
  const from = ["--from", "porcelain", "--to", threadId, "--type", "handoff"];
  const mail = ["--subject", "Porcelain review", "--body-file", "-", "--json"];
  await run(orca, ["orchestration", "send", ...from, ...mail], { cwd, timeout, input: text });
  return { status: "queued" };
};

function senderFor({ kind, runsIn }: AgentTarget): Send | undefined {
  if (kind === "t3") return sendToT3;
  if (kind === "codex") return sendToCodex;
  if (kind !== "cli") return undefined;
  if (runsIn === "claude") return deliverToClaude;
  return runsIn === "orca" ? sendToOrca : undefined;
}

export const deliverToAgent: Deliver = async (target, text, cwd, account) => {
  const { kind, threadId } = target;
  const send = senderFor(target);
  if (!send || threadId === undefined) return { status: "copy_only" };
  try {
    return await send(threadId, text, cwd, account);
  } catch (error) {
    console.error(
      `${target.runsIn ?? kind} didn't take the message`,
      error instanceof RunError ? error.stderr : error,
    );
    return { status: "failed" };
  }
};
