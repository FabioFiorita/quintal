import { CapshugApiError, useRecordOpened, useSession } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useWhenOpened } from "../../ui/index.ts";

export function useReportOpened() {
  const account = useSession().data?.account.id;
  const { locale } = useLanguage();
  const recordOpened = useRecordOpened();
  const { reporting } = useIntegrations();
  useWhenOpened(account === undefined ? undefined : `${account}:${locale}`, () =>
    recordOpened.mutate(
      { language: locale },
      {
        onError: (error) => {
          if (error instanceof CapshugApiError)
            reporting.report(error, { where: "app", fatal: false });
        },
      },
    ),
  );
}
