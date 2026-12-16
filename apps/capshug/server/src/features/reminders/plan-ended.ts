import { hasBasicTracking, remindersStopAt, type RemindersStopReason } from "@capshug/contracts";
import {
  confirmedLapsed,
  entitled,
  type SubscriptionsContext,
} from "@quintal/subscriptions/server";
import { localDateOf } from "../medicines/occurrences.pure.ts";
import type { ReminderStore } from "./domain.ts";

export interface PlanEndedContext {
  subscriptions: SubscriptionsContext;
  reminders: Pick<ReminderStore, "planReminderAccount">;
}

export interface RemindersStop {
  at: string;
  on: string;
  reason: RemindersStopReason;
}

async function stopAfterPlan(
  context: PlanEndedContext,
  accountId: string,
): Promise<RemindersStop | null> {
  const account = await context.reminders.planReminderAccount(accountId);
  if (!account || hasBasicTracking(account.receipt, account.nonArchived)) return null;
  const ended = (await context.subscriptions.store.get(accountId))?.expiresAt ?? null;
  const at = remindersStopAt(ended ?? account.createdAt);
  return {
    at,
    on: localDateOf(at, account.timeZone),
    reason: ended === null ? "never_subscribed" : "plan_ended",
  };
}

export async function remindersStop(context: PlanEndedContext, accountId: string) {
  if (!(await confirmedLapsed(context.subscriptions, accountId))) return null;
  return stopAfterPlan(context, accountId);
}

export async function remindersStopFor(
  context: PlanEndedContext,
  accountId: string,
  now: string,
): Promise<RemindersStop | null> {
  if (entitled(await context.subscriptions.store.get(accountId), now)) return null;
  return stopAfterPlan(context, accountId);
}
