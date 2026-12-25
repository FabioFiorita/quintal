import { OfflineNote as Note, useLanguage } from "../../ui/index.ts";

export function OfflineNote() {
  const { t } = useLanguage();
  return <Note>{t("offline.note")}</Note>;
}
