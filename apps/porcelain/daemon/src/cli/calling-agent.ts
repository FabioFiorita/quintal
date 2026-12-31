import type { AgentTarget } from "@porcelain/contracts";

const chat = (threadId: string | undefined, agent: Omit<AgentTarget, "threadId">) =>
  threadId ? { ...agent, threadId } : undefined;

export function callingAgent(env: NodeJS.ProcessEnv) {
  const orca = env.ORCA_AGENT_SESSION_ID;
  return (
    chat(env.T3CODE_THREAD_ID, { kind: "t3" }) ??
    chat(orca ? `orca_session_id:${orca}` : env.ORCA_TERMINAL_HANDLE, {
      kind: "cli",
      runsIn: "orca",
    }) ??
    chat(env.CODEX_THREAD_ID, { kind: "codex" }) ??
    chat(env.CLAUDE_CODE_SESSION_ID, { kind: "cli", runsIn: "claude" })
  );
}
