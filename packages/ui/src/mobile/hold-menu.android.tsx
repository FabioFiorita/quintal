import { useRouter } from "expo-router";
import { createContext, use, useState } from "react";
import { Pressable, View } from "react-native";
import { MenuSheet } from "./menu-sheet.tsx";
import type { HoldMenuLinkProps, HoldMenuProps } from "./menu.types.ts";

const Held = createContext({ press: () => {}, hold: () => {} });

export function HoldMenu({ href, title, sections, className, children }: HoldMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Held value={{ press: () => router.navigate(href), hold: () => setOpen(true) }}>
        <View className={className}>{children}</View>
      </Held>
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

export function HoldMenuLink({ label, className, children }: HoldMenuLinkProps) {
  const { press, hold } = use(Held);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={press}
      onLongPress={hold}
      className={className}
    >
      {children}
    </Pressable>
  );
}
