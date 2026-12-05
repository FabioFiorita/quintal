import { subscriptionStore, type RevenueCat } from "@quintal/subscriptions/server";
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
}

export const catalogSyncCron = "0 6 * * *";

export async function runScheduledJobs({ db, push, revenueCat }: JobDependencies, now: string) {
  const medicines = medicineStore(db);
  const doses = doseStore(db);
  const doseJob = await runDoseJob({ store: medicines, doses }, now).then(
    () => null,
    (error: unknown) => ({ error }),
  );
  await runReminderJob(
    {
      reminders: reminderStore(db),
      doses,
      medicines,
      push,
      subscriptions: { store: subscriptionStore(db), revenueCat, now: () => now },
    },
    now,
  );
  if (doseJob) throw doseJob.error;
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
