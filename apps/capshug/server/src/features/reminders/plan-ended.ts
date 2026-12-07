import {
  confirmedLapsed,
  entitled,
  type SubscriptionsContext,
} from "@quintal/subscriptions/server";
import { localDateOf } from "../medicines/occurrences.pure.ts";
import { remindersStopAt, type ReminderStore } from "./domain.ts";

export interface PlanEndedContext {
  subscriptions: SubscriptionsContext;
  reminders: Pick<ReminderStore, "planReminderAccount">;
}

export interface RemindersStop {
  at: string;
  on: string;
}

async function stopAfterPlan(
  context: PlanEndedContext,
  accountId: string,
): Promise<RemindersStop | null> {
  const account = await context.reminders.planReminderAccount(accountId);
  if (!account) return null;
  const ended = (await context.subscriptions.store.get(accountId))?.expiresAt ?? account.createdAt;
  const at = remindersStopAt(ended);
  return { at, on: localDateOf(at, account.timeZone) };
}

export async function remindersStop(context: PlanEndedContext, accountId: string) {
  if (!(await confirmedLapsed(context.subscriptions, accountId))) return null;
  return stopAfterPlan(context, accountId);
}

export async function remindersStopOn(context: PlanEndedContext, accountId: string, now: string) {
  if (entitled(await context.subscriptions.store.get(accountId), now)) return null;
  return (await stopAfterPlan(context, accountId))?.on ?? null;
}
