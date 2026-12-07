import { nextPlanAt } from "../medicines/domain.ts";
import { reportJobError, type ServerErrorReporting } from "@quintal/integrations/server";
import { planAhead, type DosesContext } from "./domain.ts";

export const missedDosesPerRun = 500;
export const peoplePerRun = 20;
export const doseJobName = "doses";

export type DoseJobContext = Pick<DosesContext, "store" | "doses"> & {
  reporting: ServerErrorReporting;
};

export async function runDoseJob(context: DoseJobContext, now: string) {
  await context.doses.recordMissed(now, { limit: missedDosesPerRun });
  const due = await context.store.peopleToPlan(now, peoplePerRun);
  await context.store.setNextPlans(
    due.map((person) => ({ personId: person.id, nextPlanAt: nextPlanAt(person.timeZone, now) })),
  );
  const accounts = new Set(due.filter((person) => person.hasMedicines).map((p) => p.accountId));
  for (const accountId of accounts) {
    try {
      await planAhead(context, accountId, now);
    } catch (error) {
      reportJobError(context.reporting, doseJobName, error);
    }
  }
}
