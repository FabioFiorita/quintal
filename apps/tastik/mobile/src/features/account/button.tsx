import { useRouter } from "expo-router";
import { IconButton, useLanguage } from "../../ui/index.ts";

export function AccountButton() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <IconButton
      icon="account"
      label={t("settings.title")}
      onPress={() => router.navigate("/account")}
    />
  );
}
