import type { SendEmail } from "@quintal/email";
import { runReportedJob, type ServerErrorReporting } from "@quintal/integrations/server";
import {
  remindTrialsEnding,
  trialReminderStore,
  type RevenueCat,
} from "@quintal/subscriptions/server";
import { productTrialEmail, type ServerProduct } from "./product.ts";

export interface ServerJob {
  name: string;
  cron?: string;
  run: () => Promise<unknown>;
}

export interface JobServices {
  db: Parameters<typeof trialReminderStore>[0];
  origin: string;
  revenueCat: RevenueCat;
  sendEmail: SendEmail;
  reporting: ServerErrorReporting;
  now: () => string;
}

export async function runJobs(
  product: ServerProduct,
  jobs: readonly ServerJob[],
  { cron, db, origin, revenueCat, sendEmail, reporting, now }: JobServices & { cron: string },
) {
  const trialReminders: ServerJob = {
    name: "trial-reminders",
    run: () =>
      remindTrialsEnding({
        store: trialReminderStore(db),
        revenueCat,
        send: sendEmail,
        email: productTrialEmail(product, origin),
        now: now(),
      }),
  };
  const ownTime = jobs.filter((job) => job.cron === cron);
  const due = ownTime.length
    ? ownTime
    : [...jobs.filter((job) => job.cron === undefined), trialReminders];
  const failures: unknown[] = [];
  for (const { name, run } of due) {
    await runReportedJob(reporting, name, run).catch((error: unknown) => failures.push(error));
  }
  if (failures.length > 0) throw failures[0];
}
