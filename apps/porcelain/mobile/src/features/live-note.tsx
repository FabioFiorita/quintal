import { View } from "react-native";
import { useLanguage } from "../language.ts";
import { Notice, Text } from "../ui/index.ts";
import { useLive } from "./live.ts";

export function LiveNote({ fixed = false }: { fixed?: boolean }) {
  const { t } = useLanguage();
  if (useLive() !== "lost") return null;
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
