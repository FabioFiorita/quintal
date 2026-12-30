import { useState } from "react";
import { View } from "react-native";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";
import { DrawnSheet } from "./drawn-sheet.tsx";
import { shownSections, type MenuOption, type MenuSection } from "./menu.types.ts";
import { SheetHeading, SheetOption } from "./sheet-option.tsx";

export function MenuSheet({
  title,
  titleVariant,
  sections,
  open,
  staysOpen = false,
  onClose,
}: {
  title: string;
  titleVariant?: "heading" | "name";
  sections: readonly MenuSection[];
  open: boolean;
  staysOpen?: boolean;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<MenuOption>();
  useWhenReady(open ? undefined : chosen, ({ onPress }) => {
    setChosen(undefined);
    onPress();
  });
  return (
    <DrawnSheet menu open={open} title={title} titleVariant={titleVariant} onClose={onClose}>
      {shownSections(sections).map(({ key, title: heading, options }, index) => (
        <View key={key} className="gap-1">
          {heading ? (
            <SheetHeading>{heading}</SheetHeading>
          ) : index > 0 ? (
            <View className="mx-3 my-1 h-px bg-border" />
          ) : null}
          {options.map((option) => (
            <SheetOption
              key={option.label}
              label={option.label}
              selected={option.selected}
              danger={option.danger}
              onPress={() => {
                if (option.selected !== undefined && staysOpen) return option.onPress();
                setChosen(option);
                onClose();
              }}
            />
          ))}
        </View>
      ))}
    </DrawnSheet>
  );
}
