import { IconButton } from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useAccountLanguage } from "./language.ts";

export function AccountButton() {
  const { t } = useAccountLanguage();
  const router = useRouter();
  return (
    <IconButton
      icon="account"
      label={t("settings.title")}
      onPress={() => router.navigate("/account")}
    />
  );
}
