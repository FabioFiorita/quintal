import { useLiveUpdates } from "@porcelain/client";
import { View } from "react-native";
import { useLanguage } from "../language.ts";
import { Notice, Text } from "../ui/index.ts";

export function LiveNote({ fixed = false }: { fixed?: boolean }) {
  const { t } = useLanguage();
  if (useLiveUpdates() !== "lost") return null;
  return (
    <View className={fixed ? "px-4 py-3" : ""}>
      <Notice>
        <Text variant="quiet" live>
          {t("connection.lost")}
        </Text>
      </Notice>
    </View>
  );
}
