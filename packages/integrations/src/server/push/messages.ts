import type { ServerErrorContext, ServerErrorReporting } from "../error-reporting.ts";

interface Alert<Data> {
  readonly kind: "alert";
  readonly token: string;
  readonly title: string;
  readonly body: string | null;
  readonly category: string | null;
  readonly data: Data;
}

export type PushMessage<Data = unknown, Urgent extends Data = Data> =
  | (Alert<Data> & { readonly level?: undefined })
  | (Alert<Urgent> & { readonly level: "time-sensitive" | "critical" })
  | { readonly kind: "silent"; readonly token: string; readonly data: Data };

export interface PushProblem {
  readonly code: string;
  readonly provider: string | null;
}

export type PushOutcome =
  | { readonly status: "sent"; readonly ticket: string }
  | { readonly status: "rejected" }
  | { readonly status: "failed"; readonly problem: PushProblem };

export type PushReceipt =
  | { readonly status: "delivered" }
  | { readonly status: "rejected" }
  | { readonly status: "failed"; readonly problem: PushProblem };

export interface PushSender {
  send(messages: readonly PushMessage[]): Promise<PushOutcome[]>;
  receipts(tickets: readonly string[]): Promise<Map<string, PushReceipt>>;
}

export const pushServiceUnreachable = "PushServiceUnreachable";

const problemName = /^[A-Za-z][A-Za-z0-9]{0,63}$/;

function nameOrNull(value: unknown) {
  return typeof value === "string" && problemName.test(value) ? value : null;
}

export function pushProblem(code: unknown, provider: unknown = null): PushProblem {
  return { code: nameOrNull(code) ?? "UnknownPushError", provider: nameOrNull(provider) };
}

export function unreachable(): PushOutcome {
  return { status: "failed", problem: pushProblem(pushServiceUnreachable) };
}

function problemError({ code, provider }: PushProblem) {
  const error = Object.assign(new Error(), { name: code });
  if (provider !== null) error.cause = Object.assign(new Error(), { name: provider });
  return error;
}

export function reportPushProblems(
  reporting: ServerErrorReporting,
  problems: readonly PushProblem[],
  place: ServerErrorContext,
) {
  for (const problem of problems) reporting.report(problemError(problem), place);
}
