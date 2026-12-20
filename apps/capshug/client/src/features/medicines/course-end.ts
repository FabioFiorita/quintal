import type { CourseEnd } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export interface SetCourseEndVariables {
  readonly medicineId: string;
  readonly end: CourseEnd;
}

export function setCourseEndMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    ({ medicineId, end }: SetCourseEndVariables) => client.setCourseEnd(medicineId, end),
    ({ medicineId, end: { courseEndsAt, courseEndsAtStock } }) => ({
      medicineId,
      change: (medicine) => ({ ...medicine, courseEndsAt, courseEndsAtStock }),
    }),
  );
}

export function useSetCourseEnd() {
  return useMutation(setCourseEndMutationOptions(useCapshugClient()));
}
