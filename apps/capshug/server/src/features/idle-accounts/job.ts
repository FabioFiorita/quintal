import { translator } from "@capshug/i18n";
import { localeFrom, type AccountEmailLocale } from "@quintal/auth/server";
import type { RenderedEmail, SendEmail } from "@quintal/email";
import { freshSubscription, type SubscriptionsContext } from "@quintal/subscriptions/server";
import type { PushSender } from "../../integrations/push/messages.ts";
import type { ReminderStore } from "../reminders/domain.ts";
import { sendPushes } from "../reminders/push.ts";
import {
  deletesAtAfter,
  idleWindow,
  mayDelete,
  nextStep,
  type IdleAccount,
  type IdleAccountStore,
} from "./domain.ts";

export interface DeletionNotice {
  locale: AccountEmailLocale;
  timeZone: string | null;
  deletesAt: string;
}

export interface IdleAccountEmail {
  write(step: "first_warning" | "final_warning", notice: DeletionNotice): RenderedEmail;
}

export interface IdleAccountsContext {
  store: IdleAccountStore;
  subscriptions: SubscriptionsContext;
  reminders: Pick<ReminderStore, "activeDevices" | "disable">;
  push: PushSender;
  send: SendEmail;
  email: IdleAccountEmail;
  /** The same deletion as the person's own Delete account. */
  deleteAccount: (accountId: string) => Promise<boolean>;
  now: string;
  perRun?: number;
}

export class IdleAccountsError extends Error {
  constructor(failed: number, cause: unknown) {
    super(`${failed} steps for accounts nobody opens didn't finish; the next run tries again.`, {
      cause,
    });
    this.name = "IdleAccountsError";
  }
}

/** Any doubt counts as a subscriber: when RevenueCat can't answer, nothing happens to the account. */
async function subscribed(context: IdleAccountsContext, accountId: string) {
  try {
    return (await freshSubscription(context.subscriptions, accountId)).active;
  } catch (error) {
    console.error("Couldn't check the subscription of an account nobody opens", accountId, error);
    return true;
  }
}

async function askIfStillTaking(context: IdleAccountsContext, account: IdleAccount) {
  const devices = await context.reminders.activeDevices([account.accountId]);
  const outcomes = await sendPushes(
    context,
    devices.map((device) => {
      const t = translator(device.language);
      return {
        deviceId: device.id,
        message: {
          kind: "alert" as const,
          token: device.pushToken,
          title: t("idleAccount.pushTitle"),
          body: t("idleAccount.pushBody"),
          level: "time-sensitive" as const,
          category: null,
          data: { kind: "still_taking" as const },
        },
      };
    }),
    context.now,
  );
  if (outcomes.length > 0 && outcomes.every((outcome) => outcome === "failed")) {
    throw new Error("The push service didn't take the last push.");
  }
}

async function warn(
  context: IdleAccountsContext,
  account: IdleAccount,
  step: "first_warning" | "final_warning",
) {
  const deletesAt = deletesAtAfter(account, step, context.now);
  await context.send({
    to: account.email,
    onceKey: `idle-account/${account.accountId}/${account.openedAt}/${step}`,
    ...context.email.write(step, {
      locale: localeFrom(account.language),
      timeZone: account.timeZone,
      deletesAt,
    }),
  });
  await context.store.settle(
    account,
    step === "first_warning"
      ? { firstWarningAt: context.now, deletesAt }
      : { finalWarningAt: context.now, deletesAt },
  );
}

export async function runIdleAccountJob(context: IdleAccountsContext) {
  const { store, now, perRun = 25 } = context;
  await store.startClocks(now);
  const window = idleWindow(now);
  const outcome = { asked: 0, warned: 0, deleted: 0, subscribed: 0, failed: 0 };
  let firstFailure: unknown;
  for (const account of await store.due(window, perRun)) {
    const step = nextStep(account, now);
    if (step === null) continue;
    if (!(await store.claim(account, now, window.claimsBefore))) continue;
    try {
      if (await subscribed(context, account.accountId)) {
        await store.release(account);
        outcome.subscribed += 1;
        continue;
      }
      if (step === "ask") {
        await askIfStillTaking(context, account);
        await store.settle(account, { askedAt: now });
        outcome.asked += 1;
      } else if (step === "delete") {
        const stillIdle = (await store.openedAt(account.accountId)) === account.openedAt;
        if (!stillIdle || !mayDelete(account, now)) {
          await store.release(account);
          continue;
        }
        await context.deleteAccount(account.accountId);
        outcome.deleted += 1;
      } else {
        await warn(context, account, step);
        outcome.warned += 1;
      }
    } catch (error) {
      await store.release(account);
      outcome.failed += 1;
      firstFailure ??= error;
    }
  }
  if (outcome.failed > 0) throw new IdleAccountsError(outcome.failed, firstFailure);
  return outcome;
}
