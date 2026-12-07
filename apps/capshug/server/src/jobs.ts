import type { SendEmail } from "@quintal/email";
import {
  remindTrialsEnding,
  subscriptionStore,
  trialReminderStore,
  type RevenueCat,
} from "@quintal/subscriptions/server";
import { capshugIdleAccount, capshugTrialEnding } from "./features/accounts/email.ts";
import type { PushSender } from "./integrations/push/messages.ts";
import { runDoseJob } from "./features/doses/job.ts";
import { doseStore } from "./features/doses/store.ts";
import { runIdleAccountJob } from "./features/idle-accounts/job.ts";
import { idleAccountStore } from "./features/idle-accounts/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { runReminderJob } from "./features/reminders/job.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { syncAnvisaCatalog } from "./integrations/catalog/anvisa-sync.ts";
import { anvisaCatalogStore } from "./integrations/catalog/store.ts";

export interface JobDependencies {
  db: D1Database;
  push: PushSender;
  revenueCat: RevenueCat;
  sendEmail: SendEmail;
  deleteAccount: (accountId: string) => Promise<boolean>;
}

export const catalogSyncCron = "0 6 * * *";
export const idleAccountsCron = "30 * * * *";

const caught = (error: unknown) => ({ error });

export async function runScheduledJobs(
  { db, push, revenueCat, sendEmail }: Omit<JobDependencies, "deleteAccount">,
  now: string,
) {
  const medicines = medicineStore(db);
  const doses = doseStore(db);
  const doseJob = await runDoseJob({ store: medicines, doses }, now).then(() => null, caught);
  const reminderJob = await runReminderJob(
    {
      reminders: reminderStore(db),
      doses,
      medicines,
      push,
      subscriptions: { store: subscriptionStore(db), revenueCat, now: () => now },
      idleAccounts: idleAccountStore(db),
    },
    now,
  ).then(() => null, caught);
  const trialJob = await remindTrialsEnding({
    store: trialReminderStore(db),
    revenueCat,
    send: sendEmail,
    email: capshugTrialEnding(),
    now,
  }).then(() => null, caught);
  const failed = doseJob ?? reminderJob ?? trialJob;
  if (failed) throw failed.error;
}

export async function runIdleAccounts(
  { db, push, revenueCat, sendEmail, deleteAccount }: JobDependencies,
  now: string,
) {
  return runIdleAccountJob({
    store: idleAccountStore(db),
    subscriptions: { store: subscriptionStore(db), revenueCat, now: () => now },
    reminders: reminderStore(db),
    push,
    send: sendEmail,
    email: capshugIdleAccount(),
    deleteAccount,
    now,
  });
}

export async function runCron(
  cron: string,
  dependencies: JobDependencies & { request: typeof fetch },
  now: string,
) {
  if (cron === idleAccountsCron) {
    await runIdleAccounts(dependencies, now);
    return;
  }
  if (cron === catalogSyncCron) {
    await syncAnvisaCatalog(anvisaCatalogStore(dependencies.db), dependencies.request, now);
    return;
  }
  await runScheduledJobs(dependencies, now);
}
