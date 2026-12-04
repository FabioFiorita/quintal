import { useMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import type { ReactNode } from "react";
import { ErrorState, Loading, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "./problems.ts";

export function WithMedicine({
  medicineId,
  title,
  children,
}: {
  medicineId: string;
  title: string;
  children: (medicine: Medicine) => ReactNode;
}) {
  const { t } = useLanguage();
  const medicine = useMedicine(medicineId);
  if (medicine.isPending) return <Loading label={title} />;
  if (!medicine.data) {
    return (
      <ErrorState
        title={medicine.error ? problemMessage(t, medicine.error) : t("medicines.gone")}
        retryLabel={t("app.retry")}
        onRetry={() => void medicine.refetch()}
      />
    );
  }
  return children(medicine.data);
}
