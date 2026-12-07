import { View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { useKeptPurchaseSeen } from "../paywall/entry-gate.tsx";

export function KeptPurchaseScreen() {
  const { t } = useLanguage();
  const seen = useKeptPurchaseSeen();
  return (
    <View className="flex-1 gap-6 bg-background px-4 pt-6">
      <Text variant="title">{t("keptPurchase.title")}</Text>
      <Button label={t("keptPurchase.continue")} onPress={() => void seen()} />
    </View>
  );
}
