import { Stack, useNavigation } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useBeforeRemoval } from "../ui/hooks/use-before-removal.ts";
import type { HeaderActionsProps, HeaderIcon } from "./header-actions.types.ts";
import { IconButton } from "./icon-button.tsx";
import { MenuSheet } from "./menu-sheet.tsx";

export function HeaderActions({ side = "right", actions }: HeaderActionsProps) {
  const navigation = useNavigation();
  const [open, setOpen] = useState<HeaderIcon>();
  const slot = side === "left" ? "headerLeft" : "headerRight";
  useBeforeRemoval(() => navigation.setOptions({ [slot]: undefined }));
  const buttons = () => (
    <View className="flex-row items-center gap-1">
      {actions.map((action) => (
        <IconButton
          key={action.icon}
          icon={action.icon}
          label={action.label}
          onPress={"menu" in action ? () => setOpen(action.icon) : action.onPress}
        />
      ))}
    </View>
  );
  const shown = actions.length > 0 ? buttons : undefined;
  return (
    <>
      <Stack.Screen options={{ [slot]: shown }} />
      {actions.map((action) =>
        "menu" in action ? (
          <MenuSheet
            key={action.icon}
            title={action.about ?? action.label}
            titleVariant={action.about === undefined ? "heading" : "name"}
            sections={action.menu}
            staysOpen
            open={open === action.icon}
            onClose={() => setOpen(undefined)}
          />
        ) : null,
      )}
    </>
  );
}
