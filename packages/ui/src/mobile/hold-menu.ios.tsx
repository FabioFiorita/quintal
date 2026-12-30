import { Link, useRouter } from "expo-router";
import { createContext, use } from "react";
import { Pressable, View } from "react-native";
import { shownSections, type HoldMenuLinkProps, type HoldMenuProps } from "./menu.types.ts";

const Destination = createContext<HoldMenuProps["href"]>("/");

export function HoldMenu({ href, sections, className, children }: HoldMenuProps) {
  return (
    <Destination value={href}>
      <Link href={href} asChild>
        <Link.Trigger>
          <View className="grow">
            <View className={className}>{children}</View>
          </View>
        </Link.Trigger>
        <Link.Menu>
          {shownSections(sections).map(({ key, title, options }) => (
            <Link.Menu key={key} inline title={title}>
              {options.map(({ label, selected, danger, onPress }) => (
                <Link.MenuAction key={label} isOn={selected} destructive={danger} onPress={onPress}>
                  {label}
                </Link.MenuAction>
              ))}
            </Link.Menu>
          ))}
        </Link.Menu>
      </Link>
    </Destination>
  );
}

export function HoldMenuLink({ label, className, children }: HoldMenuLinkProps) {
  const router = useRouter();
  const href = use(Destination);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.navigate(href)}
      className={className}
    >
      {children}
    </Pressable>
  );
}
