import type { Made } from "@porcelain/client";
import { View } from "react-native";
import { StatusText, Text, useLanguage } from "../../ui/index.ts";

export function MadeAt({ made: { revision, when, earlier } }: { made: Made }) {
  const { t } = useLanguage();
  return (
    <View className="shrink">
      <View className="flex-row flex-wrap items-center gap-x-3">
        {revision ? <Text variant="quiet">{revision}</Text> : null}
        <Text variant="quiet">{when}</Text>
      </View>
      {earlier ? <StatusText tone="amber">{t("briefing.earlier")}</StatusText> : null}
    </View>
  );
}
