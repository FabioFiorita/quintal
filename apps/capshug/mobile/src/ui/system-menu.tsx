import { Button, Host, Image, Menu } from "@expo/ui/swift-ui";
import { accessibilityLabel, contentShape, frame, shapes } from "@expo/ui/swift-ui/modifiers";
import { useCSSVariable } from "uniwind";
import type { MenuOption } from "./menu-button.tsx";

export default function SystemMenu({
  label,
  options,
}: {
  label: string;
  options: readonly MenuOption[];
}) {
  const color = useCSSVariable("--color-foreground");
  return (
    <Host matchContents>
      <Menu
        modifiers={[accessibilityLabel(label)]}
        label={
          <Image
            systemName="ellipsis"
            size={18}
            color={typeof color === "string" ? color : undefined}
            modifiers={[frame({ width: 44, height: 44 }), contentShape(shapes.rectangle())]}
          />
        }
      >
        {options.map((option) => (
          <Button
            key={option.label}
            label={option.label}
            role={option.danger ? "destructive" : "default"}
            onPress={option.onPress}
          />
        ))}
      </Menu>
    </Host>
  );
}
