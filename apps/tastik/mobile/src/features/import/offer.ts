import { useImportOffer } from "@quintal/import/mobile";
import { useSession, useTastikClient, v4ImportReceiptQueryOptions } from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { findOldTastik } from "./find.ts";

export function useTastikImport({ enabled }: { enabled: boolean }) {
  const { oldAppData, importDevice, reporting, analytics } = useIntegrations();
  const { t } = useLanguage();
  const client = useTastikClient();
  const session = useSession();
  const offer = useImportOffer({
    accountId: enabled ? session.data?.account.id : undefined,
    find: () =>
      findOldTastik(oldAppData, {
        now: new Date(),
        untitled: { list: t("import.untitledList"), item: t("import.untitledItem") },
      }).catch((error: unknown) => {
        reporting.report(error, { where: "app", fatal: false });
        throw error;
      }),
    device: importDevice,
    receipt: v4ImportReceiptQueryOptions(client),
    importedAt: (receipt) => receipt?.importedAt ?? null,
    record: ({ event, properties }) => analytics.record(event, properties),
  });
  return { ...offer, checking: offer.checking || (enabled && session.isPending) };
}
