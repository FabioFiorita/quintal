import { Stack } from "expo-router";
import type { HeaderActionsProps, HeaderIcon } from "./header-actions.types.ts";
import { shownSections } from "./menu.types.ts";

const symbols = {
  account: "person.crop.circle",
  alert: "exclamationmark.circle",
  archive: "archivebox",
  close: "xmark",
  filter: "line.3.horizontal.decrease",
  more: "ellipsis",
  next: "chevron.right",
  plus: "plus",
  previous: "chevron.left",
  search: "magnifyingglass",
  settings: "gearshape",
  sidebar: "sidebar.left",
  sort: "arrow.up.arrow.down",
} as const satisfies Record<HeaderIcon, string>;

export function HeaderActions({ side = "right", actions }: HeaderActionsProps) {
  return (
    <Stack.Toolbar placement={side}>
      {actions.map((action) =>
        "menu" in action ? (
          <Stack.Toolbar.Menu
            key={action.icon}
            icon={symbols[action.icon]}
            accessibilityLabel={action.label}
          >
            {shownSections(action.menu).map(({ key, title, options }) => (
              <Stack.Toolbar.Menu key={key} inline title={title}>
                {options.map(({ label, selected, danger, onPress }) => (
                  <Stack.Toolbar.MenuAction
                    key={label}
                    isOn={selected}
                    destructive={danger}
                    onPress={onPress}
                  >
                    {label}
                  </Stack.Toolbar.MenuAction>
                ))}
              </Stack.Toolbar.Menu>
            ))}
          </Stack.Toolbar.Menu>
        ) : (
          <Stack.Toolbar.Button
            key={action.icon}
            icon={symbols[action.icon]}
            accessibilityLabel={action.label}
            onPress={action.onPress}
          />
        ),
      )}
    </Stack.Toolbar>
  );
}
