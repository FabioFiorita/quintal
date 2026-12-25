import type { ServerWording } from "@quintal/auth/server";
import { actionEmail, type EmailBrand, type RenderedEmail, type SendEmail } from "@quintal/email";
import { localeFrom, type Locale } from "@quintal/i18n/locales";
import { appStoreSubscriptionsUrl, type RevenueCat } from "./domain.ts";

const hour = 60 * 60 * 1000;

const remindBeforeTrialEndsMs = 48 * hour;

const cancelBeforeTrialEndsMs = 24 * hour;

const claimLapsesAfterMs = 15 * 60 * 1000;

export type TrialStore = "app_store" | "web";

export interface TrialEnding {
  locale: Locale;
  timeZone: string | null;
  store: TrialStore;
  endsAt: string;
}

export interface TrialReminderCandidate {
  accountId: string;
  email: string;
  periodEndsAt: string;
  locale: string | null;
  timeZone: string | null;
}

type ReminderKey = Pick<TrialReminderCandidate, "accountId" | "periodEndsAt">;

export interface TrialReminderWindow {
  after: string;
  until: string;
  claimsBefore: string;
}

export interface TrialReminderStore {
  candidates(window: TrialReminderWindow, limit: number): Promise<TrialReminderCandidate[]>;
  claim(key: ReminderKey, now: string, claimsBefore: string): Promise<boolean>;
  release(key: ReminderKey): Promise<void>;
  settle(key: ReminderKey, state: "sent" | "not_a_trial", now: string): Promise<void>;
  postpone(key: ReminderKey, periodEndsAt: string): Promise<void>;
}

export interface TrialEndingEmail {
  stores: readonly TrialStore[];
  write(trial: TrialEnding): RenderedEmail;
}

export interface TrialReminderDependencies {
  store: TrialReminderStore;
  revenueCat: RevenueCat;
  send: SendEmail;
  email: TrialEndingEmail;
  now: string;
  perRun?: number;
}

const iso = (time: number) => new Date(time).toISOString();

async function endingTrial(
  revenueCat: RevenueCat,
  accountId: string,
  stores: readonly TrialStore[],
  { after, until }: TrialReminderWindow,
) {
  const subscriptions = await revenueCat.subscriptions(accountId);
  for (const subscription of subscriptions) {
    const { store, periodEndsAt } = subscription;
    if (!subscription.givesAccess || !subscription.trialing || !subscription.renews) continue;
    if (periodEndsAt === null || !stores.some((sold) => sold === store)) continue;
    const endsAt = Date.parse(periodEndsAt);
    if (endsAt > Date.parse(until)) return { due: false as const, endsAt: periodEndsAt };
    if (endsAt > Date.parse(after)) {
      return { due: true as const, store: store as TrialStore, endsAt: periodEndsAt };
    }
  }
  return null;
}

export class TrialRemindersError extends Error {
  constructor(failed: number, cause: unknown) {
    super(`${failed} free-trial reminders didn't go out; the next run tries again.`, { cause });
    this.name = "TrialRemindersError";
  }
}

export async function remindTrialsEnding({
  store,
  revenueCat,
  send,
  email,
  now,
  perRun = 10,
}: TrialReminderDependencies) {
  const at = Date.parse(now);
  const window = {
    after: iso(at + cancelBeforeTrialEndsMs),
    until: iso(at + remindBeforeTrialEndsMs),
    claimsBefore: iso(at - claimLapsesAfterMs),
  };
  const outcome = { sent: 0, notATrial: 0, later: 0, failed: 0 };
  let firstFailure: unknown;
  for (const candidate of await store.candidates(window, perRun)) {
    if (!(await store.claim(candidate, now, window.claimsBefore))) continue;
    try {
      const trial = await endingTrial(revenueCat, candidate.accountId, email.stores, window);
      if (!trial) {
        await store.settle(candidate, "not_a_trial", now);
        outcome.notATrial += 1;
        continue;
      }
      if (!trial.due) {
        await store.postpone(candidate, trial.endsAt);
        outcome.later += 1;
        continue;
      }
      await send({
        to: candidate.email,
        onceKey: `trial-ending/${candidate.accountId}/${trial.endsAt}`,
        ...email.write({
          locale: localeFrom(candidate.locale),
          timeZone: candidate.timeZone,
          store: trial.store,
          endsAt: trial.endsAt,
        }),
      });
      await store.settle(candidate, "sent", now);
      outcome.sent += 1;
    } catch (error) {
      await store.release(candidate);
      outcome.failed += 1;
      firstFailure ??= error;
    }
  }
  if (outcome.failed > 0) throw new TrialRemindersError(outcome.failed, firstFailure);
  return outcome;
}

export type TrialEmailWording =
  | "trialEmail.subject"
  | "trialEmail.preheader"
  | "trialEmail.heading"
  | "trialEmail.intro"
  | "trialEmail.keep"
  | "trialEmail.manageOnPhone"
  | "trialEmail.openSubscriptions"
  | "email.fallback";

export interface SoldOnWeb {
  accountUrl: string;
  wording: ServerWording<"trialEmail.manageOnWeb" | "trialEmail.openAccount">;
}

function formatDate({ locale, timeZone, endsAt }: TrialEnding) {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    timeZone: timeZone ?? "UTC",
  }).format(new Date(endsAt));
}

export function trialEndingEmail({
  brand,
  wording,
  soldOnWeb,
}: {
  brand: EmailBrand;
  wording: ServerWording<TrialEmailWording>;
  soldOnWeb: SoldOnWeb | null;
}): TrialEndingEmail {
  return {
    stores: soldOnWeb ? ["app_store", "web"] : ["app_store"],
    write(trial) {
      const { locale, store } = trial;
      const t = (key: TrialEmailWording) =>
        wording[locale][key].replaceAll("{{date}}", formatDate(trial));
      const where =
        store === "web" && soldOnWeb
          ? {
              url: soldOnWeb.accountUrl,
              how: soldOnWeb.wording[locale]["trialEmail.manageOnWeb"],
              action: soldOnWeb.wording[locale]["trialEmail.openAccount"],
            }
          : {
              url: appStoreSubscriptionsUrl,
              how: t("trialEmail.manageOnPhone"),
              action: t("trialEmail.openSubscriptions"),
            };
      return actionEmail(brand, {
        locale,
        subject: t("trialEmail.subject"),
        preheader: t("trialEmail.preheader"),
        heading: t("trialEmail.heading"),
        intro: `${t("trialEmail.intro")} ${where.how}`,
        action: { label: where.action, url: where.url },
        fallback: t("email.fallback"),
        ignore: t("trialEmail.keep"),
      });
    },
  };
}
