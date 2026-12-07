import type { Medicine } from "@capshug/contracts";

export function takesAsNeeded(medicine: Medicine) {
  return (
    medicine.status === "active" &&
    !medicine.finished &&
    medicine.schedules.some(({ kind }) => kind === "as_needed")
  );
}
