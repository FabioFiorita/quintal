import { IconButton, type HeaderAction } from "@quintal/ui/mobile";
import { useRouter } from "expo-router";
import { useAccountLanguage } from "./language.ts";

export function AccountButton() {
  const { icon, label, onPress } = useAccountAction();
  return <IconButton icon={icon} label={label} onPress={onPress} />;
}

export function useAccountAction() {
  const { t } = useAccountLanguage();
  const router = useRouter();
  return {
    icon: "account",
    label: t("settings.title"),
    onPress: () => router.navigate("/account"),
  } as const satisfies HeaderAction;
}
