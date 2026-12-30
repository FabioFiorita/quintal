import type { JobServices, ServerJob } from "@quintal/server";
import { subscriptionStore } from "@quintal/subscriptions/server";
import { doseJobName, runDoseJob } from "./features/medicines/doses/job.ts";
import { reminderJobName, runReminderJob } from "./features/reminders/job.ts";
import { monthJobName, sendMonthSummaries } from "./features/rhythm/month-job.ts";
import { syncAnvisaCatalog } from "./integrations/catalog/anvisa-sync.ts";
import { syncRxTermsCatalog } from "./integrations/catalog/rxterms-sync.ts";
import { anvisaCatalogStore, rxTermsStore } from "./integrations/catalog/store.ts";
import type { PushSender } from "./integrations/push/messages.ts";
import { capshugStores } from "./stores.ts";

export const catalogSyncCron = "0 6 * * *";

export function capshugJobs({
  db,
  push,
  revenueCat,
  reporting,
  now,
  request = fetch,
}: Pick<JobServices, "revenueCat" | "reporting" | "now"> & {
  db: D1Database;
  push: PushSender;
  request?: typeof fetch;
}): ServerJob[] {
  const at = now();
  const stores = capshugStores(db);
  const subscriptions = { store: subscriptionStore(db), revenueCat, now };
  const context = { ...stores, push, subscriptions, reporting };
  return [
    {
      name: doseJobName,
      run: () => runDoseJob({ store: stores.medicines, doses: stores.doses, reporting }, at),
    },
    { name: reminderJobName, run: () => runReminderJob(context, at) },
    { name: monthJobName, run: () => sendMonthSummaries(context, at) },
    {
      name: "catalog",
      cron: catalogSyncCron,
      run: () => syncAnvisaCatalog(anvisaCatalogStore(db), request, at),
    },
    {
      name: "rxterms",
      cron: "0 7 * * *",
      run: () => syncRxTermsCatalog(rxTermsStore(db), request, at),
    },
  ];
}
