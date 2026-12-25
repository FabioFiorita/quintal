import { IconButton, type MenuOption } from "@quintal/ui/mobile";
import { lazy, Suspense } from "react";
import { Platform, View } from "react-native";

const SystemMenu = lazy(() => import("./system-menu.tsx"));

export function MenuButton({
  label,
  options,
  onPress,
}: {
  label: string;
  options: readonly MenuOption[];
  onPress: () => void;
}) {
  if (Platform.OS !== "ios") return <IconButton icon="more" label={label} onPress={onPress} />;
  return (
    <View className="-m-0.5 size-11">
      <Suspense>
        <SystemMenu label={label} options={options} />
      </Suspense>
    </View>
  );
}
