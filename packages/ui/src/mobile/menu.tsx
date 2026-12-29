import { Stack } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";
import { IconButton } from "./icon-button.tsx";
import { Sheet, SheetHeading, SheetOption } from "./sheet.tsx";

export interface MenuOption {
  readonly label: string;
  readonly selected?: boolean;
  readonly danger?: boolean;
  readonly onPress: () => void;
}

export interface MenuSection {
  readonly key: string;
  readonly title?: string;
  readonly options: readonly MenuOption[];
}

const symbols = {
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
  sort: "arrow.up.arrow.down",
} as const;

interface HeaderButton {
  readonly icon: keyof typeof symbols;
  readonly label: string;
  readonly onPress: () => void;
}

interface HeaderMenu {
  readonly icon: keyof typeof symbols;
  readonly label: string;
  readonly about?: string;
  readonly menu: readonly MenuSection[];
}

export type HeaderAction = HeaderButton | HeaderMenu;

export function HeaderActions({ actions }: { actions: readonly HeaderAction[] }) {
  return Platform.OS === "ios" ? (
    <SystemActions actions={actions} />
  ) : (
    <DrawnActions actions={actions} />
  );
}

function SystemActions({ actions }: { actions: readonly HeaderAction[] }) {
  return (
    <Stack.Toolbar placement="right">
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

function DrawnActions({ actions }: { actions: readonly HeaderAction[] }) {
  const [open, setOpen] = useState<HeaderAction["icon"]>();
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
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
          ),
        }}
      />
      {actions.map((action) =>
        "menu" in action ? (
          <MenuSheet
            key={action.icon}
            title={action.about ?? action.label}
            titleVariant={action.about === undefined ? "heading" : "name"}
            sections={action.menu}
            open={open === action.icon}
            onClose={() => setOpen(undefined)}
          />
        ) : null,
      )}
    </>
  );
}

function shownSections(sections: readonly MenuSection[]) {
  return sections.filter(({ options }) => options.length > 0);
}

export function MenuSheet({
  title,
  titleVariant,
  sections,
  open,
  onClose,
}: {
  title: string;
  titleVariant?: "heading" | "name";
  sections: readonly MenuSection[];
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet menu open={open} title={title} titleVariant={titleVariant} onClose={onClose}>
      {shownSections(sections).map(({ key, title: heading, options }, index) => (
        <View key={key} className="gap-1">
          {heading ? (
            <SheetHeading>{heading}</SheetHeading>
          ) : index > 0 ? (
            <View className="mx-3 my-1 h-px bg-border" />
          ) : null}
          {options.map(({ label, selected, danger, onPress }) => (
            <SheetOption
              key={label}
              label={label}
              selected={selected}
              danger={danger}
              onPress={() => {
                if (selected === undefined) onClose();
                onPress();
              }}
            />
          ))}
        </View>
      ))}
    </Sheet>
  );
}
