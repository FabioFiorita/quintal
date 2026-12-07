import { medicinesQueryOptions, subscriptionQueryOptions, useCapshugClient } from "@capshug/client";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Loading, useLanguage } from "../../ui/index.ts";
import { useCapshugImport } from "../import/offer.ts";
import { entry } from "./entry.ts";

function firstAnswerPending({ isPending, fetchStatus, isFetched }: UseQueryResult) {
  return isPending && fetchStatus === "fetching" && !isFetched;
}

export function EntryGate({
  signedIn,
  verified,
  onboarded,
  children,
}: {
  signedIn: boolean;
  verified: boolean;
  onboarded: boolean;
  children: (opens: ReturnType<typeof entry>) => ReactNode;
}) {
  const { t } = useLanguage();
  const client = useCapshugClient();
  const ready = signedIn && verified;
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const lapsed = subscription.data?.active === false;
  const medicines = useQuery({ ...medicinesQueryOptions(client), enabled: ready && lapsed });
  const oldMedicines = useCapshugImport({ enabled: ready });
  if (oldMedicines.checking || firstAnswerPending(lapsed ? medicines : subscription)) {
    return <Loading label={t("app.title")} />;
  }
  return children(
    entry({
      signedIn,
      verified,
      subscription: subscription.data,
      medicineCount: medicines.data?.length,
      onboarded,
      importing: oldMedicines.offer.opens !== null,
    }),
  );
}
