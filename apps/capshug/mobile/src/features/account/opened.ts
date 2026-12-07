import { CapshugApiError, useRecordOpened } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useWhenOpened } from "../../ui/index.ts";

export function useReportOpened(account: string | undefined) {
  const recordOpened = useRecordOpened();
  const { reporting } = useIntegrations();
  useWhenOpened(account, () =>
    recordOpened.mutate(undefined, {
      onError: (error) => {
        if (error instanceof CapshugApiError)
          reporting.report(error, { where: "app", fatal: false });
      },
    }),
  );
}
