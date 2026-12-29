import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable } from "react-native";
import { MenuSheet } from "./menu-sheet.tsx";
import type { HoldMenuProps } from "./menu.types.ts";

export function HoldMenu({ href, label, title, sections, className, children }: HoldMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => router.navigate(href)}
        onLongPress={() => setOpen(true)}
        className={className}
      >
        {children}
      </Pressable>
      <MenuSheet
        title={title}
        titleVariant="name"
        sections={sections}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
