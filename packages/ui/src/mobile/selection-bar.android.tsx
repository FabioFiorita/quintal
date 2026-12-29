import { View } from "react-native";
import { Menu } from "./menu";
import { Pill } from "./pill.tsx";
import type { SelectionBarProps } from "./selection-bar.types.ts";

export function SelectionBar({ actions }: SelectionBarProps) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {actions.map((action) =>
        "menu" in action ? (
          <Menu key={action.icon} label={action.label} title={action.label} sections={action.menu}>
            {(open) => <Pill label={action.label} onPress={open} />}
          </Menu>
        ) : (
          <Pill key={action.icon} label={action.label} onPress={action.onPress} />
        ),
      )}
    </View>
  );
}
