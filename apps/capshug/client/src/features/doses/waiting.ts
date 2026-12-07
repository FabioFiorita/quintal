import { useChangesWaiting } from "@quintal/api/client";
import { z } from "zod";
import { doseChange } from "./keys.ts";

const changedDoses = z.union([
  z
    .object({ doses: z.array(z.object({ id: z.string() })) })
    .transform(({ doses }) => doses.map(({ id }) => id)),
  z.object({ dose: z.object({ id: z.string() }) }).transform(({ dose }) => [dose.id]),
]);

function doseIds(variables: unknown) {
  const changed = changedDoses.safeParse(variables);
  return changed.success ? changed.data : [];
}

export function useDosesWaiting(): ReadonlySet<string> {
  return new Set(useChangesWaiting(doseChange.mutationKey, doseIds).flat());
}
