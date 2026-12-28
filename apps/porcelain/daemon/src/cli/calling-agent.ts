import type { AgentTarget } from "@porcelain/contracts";

type Agent = "t3" | "orca" | "codex" | "claude";

export function agentNamed(ids: Readonly<Record<Agent, string | undefined>>) {
  const target = (threadId: string | undefined, agent: Omit<AgentTarget, "threadId">) =>
    threadId ? { ...agent, threadId } : undefined;
  return (
    target(ids.t3, { kind: "t3" }) ??
    target(ids.orca, { kind: "cli", runsIn: "orca" }) ??
    target(ids.codex, { kind: "codex" }) ??
    target(ids.claude, { kind: "cli", runsIn: "claude" })
  );
}

export function callingAgent(env: NodeJS.ProcessEnv) {
  const chat = env.ORCA_AGENT_SESSION_ID;
  return agentNamed({
    t3: env.T3CODE_THREAD_ID,
    orca: chat ? `orca_session_id:${chat}` : env.ORCA_TERMINAL_HANDLE,
    codex: env.CODEX_THREAD_ID,
    claude: env.CLAUDE_CODE_SESSION_ID,
  });
}
