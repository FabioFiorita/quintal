import type { SendEmail } from "@quintal/email";
import {
  remindTrialsEnding,
  subscriptionStore,
  trialReminderStore,
  type RevenueCat,
} from "@quintal/subscriptions/server";
import { capshugTrialEnding } from "./features/accounts/email.ts";
import type { PushSender } from "./integrations/push/messages.ts";
import { runDoseJob } from "./features/doses/job.ts";
import { doseStore } from "./features/doses/store.ts";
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
}

export const catalogSyncCron = "0 6 * * *";

const caught = (error: unknown) => ({ error });

export async function runScheduledJobs(
  { db, push, revenueCat, sendEmail }: JobDependencies,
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

export async function runCron(
  cron: string,
  dependencies: JobDependencies & { request: typeof fetch },
  now: string,
) {
  if (cron === catalogSyncCron) {
    await syncAnvisaCatalog(anvisaCatalogStore(dependencies.db), dependencies.request, now);
    return;
  }
  await runScheduledJobs(dependencies, now);
}
