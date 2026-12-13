import type { SendEmail } from "@quintal/email";
import { runReportedJob, type ServerErrorReporting } from "@quintal/integrations/server";
import {
  remindTrialsEnding,
  subscriptionStore,
  trialReminderStore,
  type RevenueCat,
} from "@quintal/subscriptions/server";
import { capshugTrialEnding } from "./features/accounts/email.ts";
import type { PushSender } from "./integrations/push/messages.ts";
import { doseJobName, runDoseJob } from "./features/doses/job.ts";
import { doseStore } from "./features/doses/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { reminderJobName, runReminderJob } from "./features/reminders/job.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { monthJobName, sendMonthSummaries } from "./features/rhythm/month-job.ts";
import { rhythmStore } from "./features/rhythm/store.ts";
import { achievementStore } from "./features/achievements/store.ts";
import { syncAnvisaCatalog } from "./integrations/catalog/anvisa-sync.ts";
import { syncRxTermsCatalog } from "./integrations/catalog/rxterms-sync.ts";
import { anvisaCatalogStore, rxTermsStore } from "./integrations/catalog/store.ts";

export interface JobDependencies {
  db: D1Database;
  push: PushSender;
  revenueCat: RevenueCat;
  sendEmail: SendEmail;
  reporting: ServerErrorReporting;
}

export const rxTermsCron = "0 7 * * *";
export const catalogSyncCron = "0 6 * * *";
export const catalogJobName = "catalog";
export const trialJobName = "trial-reminders";

const caught = (error: unknown) => ({ error });

export async function runScheduledJobs(
  { db, push, revenueCat, sendEmail, reporting }: JobDependencies,
  now: string,
) {
  const medicines = medicineStore(db);
  const doses = doseStore(db);
  const doseJob = await runReportedJob(reporting, doseJobName, () =>
    runDoseJob({ store: medicines, doses, reporting }, now),
  ).then(() => null, caught);
  const reminderJob = await runReportedJob(reporting, reminderJobName, () =>
    runReminderJob(
      {
        reminders: reminderStore(db),
        doses,
        medicines,
        push,
        subscriptions: { store: subscriptionStore(db), revenueCat, now: () => now },
        reporting,
      },
      now,
    ),
  ).then(() => null, caught);
  const monthJob = await runReportedJob(reporting, monthJobName, () =>
    sendMonthSummaries(
      {
        reminders: reminderStore(db),
        medicines,
        doses,
        rhythm: rhythmStore(db),
        achievements: achievementStore(db),
        push,
        subscriptions: { store: subscriptionStore(db), revenueCat, now: () => now },
        reporting,
      },
      now,
    ),
  ).then(() => null, caught);
  const trialJob = await runReportedJob(reporting, trialJobName, () =>
    remindTrialsEnding({
      store: trialReminderStore(db),
      revenueCat,
      send: sendEmail,
      email: capshugTrialEnding(),
      now,
    }),
  ).then(() => null, caught);
  const failed = doseJob ?? reminderJob ?? monthJob ?? trialJob;
  if (failed) throw failed.error;
}

export async function runCron(
  cron: string,
  dependencies: JobDependencies & { request: typeof fetch },
  now: string,
) {
  if (cron === rxTermsCron) {
    await runReportedJob(dependencies.reporting, "rxterms", () =>
      syncRxTermsCatalog(rxTermsStore(dependencies.db), dependencies.request, now),
    );
    return;
  }
  if (cron === catalogSyncCron) {
    await runReportedJob(dependencies.reporting, catalogJobName, () =>
      syncAnvisaCatalog(anvisaCatalogStore(dependencies.db), dependencies.request, now),
    );
    return;
  }
  await runScheduledJobs(dependencies, now);
}
