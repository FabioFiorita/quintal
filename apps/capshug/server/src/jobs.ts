import { runReportedJob, type ServerErrorReporting } from "@quintal/integrations/server";
import { subscriptionStore, type RevenueCat } from "@quintal/subscriptions/server";
import type { PushSender } from "./integrations/push/messages.ts";
import { doseJobName, runDoseJob } from "./features/doses/job.ts";
import { doseStore } from "./features/doses/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { reminderJobName, runReminderJob } from "./features/reminders/job.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { syncAnvisaCatalog } from "./integrations/catalog/anvisa-sync.ts";
import { anvisaCatalogStore } from "./integrations/catalog/store.ts";

export interface JobDependencies {
  db: D1Database;
  push: PushSender;
  revenueCat: RevenueCat;
  reporting: ServerErrorReporting;
}

export const catalogSyncCron = "0 6 * * *";
export const catalogJobName = "catalog";

export async function runScheduledJobs(
  { db, push, revenueCat, reporting }: JobDependencies,
  now: string,
) {
  const medicines = medicineStore(db);
  const doses = doseStore(db);
  const doseJob = await runReportedJob(reporting, doseJobName, () =>
    runDoseJob({ store: medicines, doses, reporting }, now),
  ).then(
    () => null,
    (error: unknown) => ({ error }),
  );
  await runReportedJob(reporting, reminderJobName, () =>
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
  );
  if (doseJob) throw doseJob.error;
}

export async function runCron(
  cron: string,
  dependencies: JobDependencies & { request: typeof fetch },
  now: string,
) {
  if (cron === catalogSyncCron) {
    await runReportedJob(dependencies.reporting, catalogJobName, () =>
      syncAnvisaCatalog(anvisaCatalogStore(dependencies.db), dependencies.request, now),
    );
    return;
  }
  await runScheduledJobs(dependencies, now);
}
