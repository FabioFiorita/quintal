import { useMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import type { ReactNode } from "react";
import { NotLoaded, useFreshAnswer, useLanguage } from "../../ui/index.ts";
import { loadProblem } from "./problems.ts";

export function WithMedicine({
  medicineId,
  title,
  children,
  waitForRefresh = false,
}: {
  medicineId: string;
  title: string;
  waitForRefresh?: boolean;
  children: (medicine: Medicine) => ReactNode;
}) {
  const { t } = useLanguage();
  const medicine = useFreshAnswer(useMedicine(medicineId), waitForRefresh);
  if (!medicine.data) {
    return (
      <NotLoaded
        loads={[medicine]}
        label={title}
        notSaved={t("medicines.notSaved")}
        problem={(error) => (error ? loadProblem(t, error) : t("medicines.gone"))}
      />
    );
  }
  return children(medicine.data);
}
