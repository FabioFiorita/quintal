import { localeFrom, type AccountEmailLocale } from "@quintal/auth/server";
import { actionEmail, type EmailBrand, type RenderedEmail, type SendEmail } from "@quintal/email";
import type { RevenueCat } from "./domain.ts";

const hour = 60 * 60 * 1000;

export const remindBeforeTrialEndsMs = 48 * hour;

export const cancelBeforeTrialEndsMs = 24 * hour;

const claimLapsesAfterMs = 15 * 60 * 1000;

export type TrialStore = "app_store" | "web";

export interface TrialEnding {
  locale: AccountEmailLocale;
  timeZone: string | null;
  store: TrialStore;
  endsAt: string;
  cancelBy: string;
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
          cancelBy: iso(Date.parse(trial.endsAt) - cancelBeforeTrialEndsMs),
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

export interface TrialDates {
  day: string;
  endsAt: string;
  cancelBy: string;
}

export interface TrialEndingWords {
  subject: string;
  preheader: string;
  heading: string;
  intro: string;
  keep: string;
  fallback: string;
}

export interface CancelTrial {
  url: string;
  words: (locale: AccountEmailLocale) => { how: string; action: string };
}

function formatDate(
  { locale, timeZone }: Pick<TrialEnding, "locale" | "timeZone">,
  at: string,
  withTime: boolean,
) {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    ...(withTime ? { timeZoneName: "short" } : {}),
    timeZone: timeZone ?? "UTC",
  }).format(new Date(at));
}

export function trialEndingEmail({
  brand,
  words,
  cancel,
}: {
  brand: EmailBrand;
  words: (locale: AccountEmailLocale, dates: TrialDates) => TrialEndingWords;
  cancel: Partial<Record<TrialStore, CancelTrial>>;
}): TrialEndingEmail {
  const stores = (["app_store", "web"] as const).filter((store) => cancel[store]);
  return {
    stores,
    write(trial) {
      const how = cancel[trial.store];
      if (!how) throw new Error(`This product doesn't sell subscriptions on ${trial.store}.`);
      const said = words(trial.locale, {
        day: formatDate(trial, trial.endsAt, false),
        endsAt: formatDate(trial, trial.endsAt, true),
        cancelBy: formatDate(trial, trial.cancelBy, true),
      });
      const cancelling = how.words(trial.locale);
      return actionEmail(brand, {
        locale: trial.locale,
        subject: said.subject,
        preheader: said.preheader,
        heading: said.heading,
        intro: `${said.intro} ${cancelling.how}`,
        action: { label: cancelling.action, url: how.url },
        fallback: said.fallback,
        ignore: said.keep,
      });
    },
  };
}
