import { lineWords } from "@porcelain/client";
import { View } from "react-native";
import { Bar, Button, type CodeRange, IconButton, Text, useLanguage } from "../../ui/index.ts";

export function LinesBar({
  range,
  onCancel,
  onComment,
}: {
  range: CodeRange;
  onCancel: () => void;
  onComment: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Bar>
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <Text variant="label" live>
            {lineWords(t, range)}
          </Text>
          <Text variant="quiet">{t("comment.moreLines.phone")}</Text>
        </View>
        <IconButton icon="close" label={t("comment.cancel")} onPress={onCancel} />
      </View>
      <Button label={t("comment.start")} onPress={onComment} />
    </Bar>
  );
}
