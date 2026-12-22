import { doseChangesSchema } from "@capshug/contracts";
import type { Context } from "hono";
import { requestTask } from "@quintal/api/server";
import { clearReminders } from "../../reminders/push.ts";
import type { MedicinesEnv } from "../../medicines/routes/shared.ts";
import type { DoseChanges } from "../domain.ts";

export const doseChangesResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: doseChangesSchema } },
});

export function clearResolvedReminders(
  context: Context<MedicinesEnv>,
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
