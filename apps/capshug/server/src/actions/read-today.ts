import type { Today } from "@capshug/contracts";
import { readToday, type DosesContext } from "../features/medicines/doses/domain.ts";
import { remindersStopFor, type PlanEndedContext } from "../features/reminders/plan-ended.ts";

export async function readTodayAndStop(
  context: DosesContext & PlanEndedContext,
  date: string,
  personId: string | undefined,
): Promise<Today> {
  const stop = await remindersStopFor(context, context.accountId, context.now());
  return {
    ...(await readToday(context, date, personId)),
    remindersStopOn: stop?.on ?? null,
    remindersStopAt: stop?.at ?? null,
    remindersStopReason: stop?.reason ?? null,
  };
}
