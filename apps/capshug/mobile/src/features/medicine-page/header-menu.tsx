import { Stack } from "expo-router";
import { useState } from "react";
import { Platform } from "react-native";
import { IconButton } from "../../ui/index.ts";
import { ActionsSheet } from "../medicines/actions-sheet.tsx";
import type { MedicineOption } from "../medicines/menu.ts";

interface HeaderMenuProps {
  label: string;
  title: string;
  options: readonly MedicineOption[];
}

export function HeaderMenu(props: HeaderMenuProps) {
  return Platform.OS === "ios" ? <SystemMenu {...props} /> : <DrawnMenu {...props} />;
}

function SystemMenu({ label, options }: HeaderMenuProps) {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel={label}>
        {options.map((option) => (
          <Stack.Toolbar.MenuAction
            key={option.label}
            destructive={option.danger}
            onPress={option.onPress}
          >
            {option.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}

function DrawnMenu({ label, title, options }: HeaderMenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <IconButton icon="more" label={label} onPress={() => setOpen(true)} />,
        }}
      />
      {open ? (
        <ActionsSheet title={title} options={options} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
