import { useIsOffline } from "@tastik/client";
import { OfflineNote as Note, useLanguage } from "../../ui/index.ts";

export function OfflineNote() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  if (!offline) return null;
  return <Note>{t("offline.note")}</Note>;
}
