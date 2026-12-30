import { linkComputerCommand } from "@porcelain/client";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { EmptyState, QuotedCode, Text } from "../../ui/index.ts";

export function LinkFirst() {
  const { t } = useLanguage();
  return (
    <View className="gap-4">
      <EmptyState title={t("account.computers.empty")} hint={t("account.computers.how")} />
      <QuotedCode code={linkComputerCommand} />
      <Text variant="quiet">{t("pair.run.where")}</Text>
    </View>
  );
}
