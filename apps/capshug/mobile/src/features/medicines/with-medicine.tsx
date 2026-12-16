import { useMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useState, type ReactNode } from "react";
import { ErrorState, Loading, useLanguage } from "../../ui/index.ts";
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
  const medicine = useMedicine(medicineId);
  const [opened, setOpened] = useState(!waitForRefresh);
  if (!opened && medicine.isSuccess && !medicine.isFetching) setOpened(true);
  if (medicine.isPending || (!opened && medicine.isFetching)) return <Loading label={title} />;
  if ((!opened && medicine.isError) || !medicine.data) {
    return (
      <ErrorState
        title={medicine.error ? loadProblem(t, medicine.error) : t("medicines.gone")}
        retryLabel={t("app.retry")}
        onRetry={() => void medicine.refetch()}
      />
    );
  }
  return children(medicine.data);
}
