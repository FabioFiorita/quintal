import type { CourseEnd } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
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

export const useSetCourseEnd = capshug.change(setCourseEndMutationOptions);
