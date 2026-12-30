import { limits, type DoseChanges } from "@capshug/contracts";
import { requestTask } from "@quintal/api/server";
import type { Context } from "hono";
import type { DosesContext } from "../features/medicines/doses/domain.ts";
import type { MedicineState } from "../features/medicines/domain.ts";
import { clearReminders } from "../features/reminders/push.ts";
import type { CapshugEnv } from "./routes.ts";

async function alarmsAhead(states: Promise<MedicineState[]>, now: string) {
  return (await states)
    .filter(({ medicine }) => medicine.alert === "alarm")
    .flatMap(({ medicine, doses }) =>
      doses
        .filter(
          ({ status, source, dueAt }) =>
            status === "pending" && source === "schedule" && dueAt > now,
        )
        .map(({ id, dueAt }) => ({ id, dueAt, rings: `${dueAt} ${medicine.personId}` })),
    )
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export async function changeAlarms<Result>(
  context: Context<CapshugEnv>,
  medicineId: string,
  change: (medicines: DosesContext) => Promise<Result>,
) {
  const { store, accountId } = context.var.medicines;
  return changeAlarmsOf(
    context,
    async (since) => {
      const state = await store.medicine(accountId, medicineId, since);
      return state ? [state] : [];
    },
    change,
  );
}

export async function changeAlarmsOf<Result>(
  context: Context<CapshugEnv>,
  affected: (since: string) => Promise<MedicineState[]>,
  change: (medicines: DosesContext) => Promise<Result>,
) {
  const {
    env,
    var: { medicines },
  } = context;
  const now = medicines.now();
  const before = await alarmsAhead(affected(now), now);
  const result = await change(medicines);
  if (before.length > 0) env.waitUntil(clearEndedAlarms());
  return result;

  async function clearEndedAlarms() {
    const kept = new Map(
      (await alarmsAhead(affected(now), now)).map(({ id, rings }) => [id, rings]),
    );
    const ended = before.filter(({ id, rings }) => kept.get(id) !== rings).map(({ id }) => id);
    await clearReminders(env, medicines.accountId, ended.slice(0, limits.dosesPerAction), now, {
      where: "request",
      task: requestTask(context),
    });
  }
}

export function clearResolvedReminders(
  context: Context<CapshugEnv>,
  accountId: string,
  changes: DoseChanges,
) {
  const resolved = changes.doses
    .filter(({ status }) => status === "taken" || status === "skipped")
    .map(({ id }) => id);
  context.env.waitUntil(
    clearReminders(context.env, accountId, resolved, context.env.now(), {
      where: "request",
      task: requestTask(context),
    }),
  );
}
