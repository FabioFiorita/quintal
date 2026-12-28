import type { AgentTarget, Delivery } from "@porcelain/contracts";
import { run, RunError } from "../../run.ts";

export type Deliver = (
  target: AgentTarget,
  text: string,
  cwd: string,
) => Promise<Delivery["status"]>;

const sendTimeout = 30_000;

function commandFor({ kind, threadId }: AgentTarget, text: string) {
  if (threadId === undefined) return undefined;
  if (kind === "t3") {
    return { command: "t3", args: ["thread", "send", threadId, "-"], input: text };
  }
  if (kind === "codex") {
    const args = ["queue", "--thread", threadId, `--message=${text}`, "--resume"];
    return { command: "codex", args, input: "" };
  }
  return undefined;
}

export const deliverToAgent: Deliver = async (target, text, cwd) => {
  if (target.kind === "cli") return "queued";
  const sending = commandFor(target, text);
  if (!sending) return "copy_only";
  try {
    await run(sending.command, sending.args, { cwd, timeout: sendTimeout, input: sending.input });
    return "delivered";
  } catch (error) {
    if (!(error instanceof RunError)) throw error;
    console.error(`${sending.command} didn't take the message`, error.stderr);
    return "failed";
  }
};
