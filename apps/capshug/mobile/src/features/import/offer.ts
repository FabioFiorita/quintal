import { legacyImportReceiptQueryOptions, useCapshugClient, useSession } from "@capshug/client";
import { useImportOffer } from "@quintal/import/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { deviceCurrency } from "../refill/currency.ts";
import { findOldCapshug } from "./find.ts";

export function useCapshugImport({ enabled }: { enabled: boolean }) {
  const { oldAppData, importDevice, reporting, analytics } = useIntegrations();
  const { t } = useLanguage();
  const client = useCapshugClient();
  const session = useSession();
  const offer = useImportOffer({
    accountId: enabled ? session.data?.account.id : undefined,
    find: () =>
      findOldCapshug(oldAppData, {
        now: new Date(),
        timeZone: client.timeZone(),
        currency: deviceCurrency(),
        unnamed: t("import.unnamed"),
        newId: client.newId,
      }).catch((error: unknown) => {
        reporting.report(error, { where: "app", fatal: false });
        throw error;
      }),
    device: importDevice,
    receipt: legacyImportReceiptQueryOptions(client),
    importedAt: (receipt) => receipt?.importedAt ?? null,
    record: ({ event, properties }) => analytics.record(event, properties),
  });
  return { ...offer, checking: offer.checking || (enabled && session.isPending) };
}
