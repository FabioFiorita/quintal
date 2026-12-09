import { View } from "react-native";
import { IconButton } from "./icon-button.tsx";
import { Text } from "./text.tsx";

export function SheetTitle({
  title,
  variant = "heading",
  closeLabel,
  onClose,
}: {
  title: string;
  variant?: "heading" | "name";
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <View className="flex-row items-center gap-2 pb-2">
      <IconButton icon="close" label={closeLabel} onPress={onClose} />
      <View className="flex-1">
        <Text variant={variant}>{title}</Text>
      </View>
    </View>
  );
}
