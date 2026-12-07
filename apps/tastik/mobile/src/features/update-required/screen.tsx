import { useUpdateRequired, type AppVersionGate } from "@quintal/api/client";
import { appStoreUrl } from "../../store-listing.ts";
import { UpdateRequired, useLanguage } from "../../ui/index.ts";

export function UpdateRequiredScreen({ gate }: { gate?: AppVersionGate }) {
  const { t } = useLanguage();
  return (
    <UpdateRequired
      visible={useUpdateRequired(gate)}
      title={t("update.title")}
      detail={t("update.detail")}
      actionLabel={t("update.appStore")}
      appStoreUrl={appStoreUrl}
    />
  );
}
