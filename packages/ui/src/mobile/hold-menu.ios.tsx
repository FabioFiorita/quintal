import { Link } from "expo-router";
import { Pressable } from "react-native";
import { shownSections, type HoldMenuProps } from "./menu.types.ts";

export function HoldMenu({ href, label, sections, className, children }: HoldMenuProps) {
  return (
    <Link href={href} asChild>
      <Link.Trigger>
        <Pressable accessibilityRole="button" accessibilityLabel={label} className={className}>
          {children}
        </Pressable>
      </Link.Trigger>
      <Link.Menu>
        {shownSections(sections).map(({ key, title, options }) => (
          <Link.Menu key={key} inline title={title}>
            {options.map(({ label: name, selected, danger, onPress }) => (
              <Link.MenuAction key={name} isOn={selected} destructive={danger} onPress={onPress}>
                {name}
              </Link.MenuAction>
            ))}
          </Link.Menu>
        ))}
      </Link.Menu>
    </Link>
  );
}
