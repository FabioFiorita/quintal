import type { AgentTarget, ProjectAccounts } from "@porcelain/contracts";
import { environmentOf } from "../../agent-accounts.ts";
import { run, RunError } from "../../run.ts";
import { deliverToClaude, type Delivered } from "./claude.ts";

export type Deliver = (
  target: AgentTarget,
  text: string,
  cwd: string,
  project: ProjectAccounts,
) => Promise<Delivered>;

type Send = (
  threadId: string,
  text: string,
  cwd: string,
  project: ProjectAccounts,
) => Promise<Delivered>;

const timeout = 30_000;
const orca = process.platform === "linux" ? "orca-ide" : "orca";

const sendToT3: Send = async (threadId, text, cwd) => {
  await run("t3", ["thread", "send", threadId, "-"], { cwd, timeout, input: text });
  return { status: "delivered" };
};

const sendToCodex: Send = async (threadId, text, cwd, { codexAccount }) => {
  const options = { cwd, timeout, env: await environmentOf("codex", codexAccount) };
  await run("codex", ["app-server", "daemon", "start"], options).catch((error: unknown) =>
    console.error("Codex's own daemon didn't start", error),
  );
  const args = ["queue", "--thread", threadId, `--message=${text}`, "--resume"];
  const { stderr } = await run("codex", args, options);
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

export const deliverToAgent: Deliver = async (target, text, cwd, project) => {
  const { kind, threadId } = target;
  const send = senderFor(target);
  if (!send || threadId === undefined) return { status: "copy_only" };
  try {
    return await send(threadId, text, cwd, project);
  } catch (error) {
    console.error(
      `${target.runsIn ?? kind} didn't take the message`,
      error instanceof RunError ? error.stderr : error,
    );
    return { status: "failed" };
  }
};
