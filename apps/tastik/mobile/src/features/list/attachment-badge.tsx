import { attachmentBadge, useList } from "@tastik/client";
import { View } from "react-native";
import { Icon, Text, useLanguage } from "../../ui/index.ts";

export function AttachmentBadge({ listId, itemId }: { listId: string; itemId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  const badge = attachmentBadge(t, list.data?.attachments ?? [], itemId);
  if (badge === undefined) return null;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={badge.label}
      className="flex-row items-center gap-1"
    >
      {badge.image ? <Icon name="image" size={16} tone="quiet" /> : null}
      <Icon name="attachment" size={16} tone="quiet" />
      <Text variant="quiet">{badge.count}</Text>
    </View>
  );
}
