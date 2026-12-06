import { medicinesQueryOptions, subscriptionQueryOptions, useCapshugClient } from "@capshug/client";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ErrorState, Loading, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../account/problems.ts";
import { loadProblem } from "../medicines/problems.ts";
import { entry } from "./entry.ts";

export function EntryGate({
  signedIn,
  onboarded,
  children,
}: {
  signedIn: boolean;
  onboarded: boolean;
  children: (opens: ReturnType<typeof entry>) => ReactNode;
}) {
  const { t } = useLanguage();
  const client = useCapshugClient();
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: signedIn });
  const lapsed = subscription.data?.active === false;
  const medicines = useQuery({ ...medicinesQueryOptions(client), enabled: signedIn && lapsed });
  const deciding = lapsed ? medicines : subscription;
  if (deciding.isPending && deciding.fetchStatus === "fetching") {
    return <Loading label={t("app.title")} />;
  }
  if (signedIn && deciding.isError && deciding.data === undefined) {
    return (
      <ErrorState
        title={lapsed ? loadProblem(t, deciding.error) : problemMessage(t, deciding.error)}
        retryLabel={t("app.retry")}
        onRetry={() => void deciding.refetch()}
      />
    );
  }
  return children(
    entry({
      signedIn,
      subscription: subscription.data,
      medicineCount: medicines.data?.length,
      onboarded,
    }),
  );
}
