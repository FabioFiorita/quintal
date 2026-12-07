import { CapshugApiError, useRecordOpened, useSession } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useWhenOpened } from "../../ui/index.ts";

/** The server keeps an account it sees opened: without a subscription, one nobody opens loses its reminders after 30 days and is deleted after a year. */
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
