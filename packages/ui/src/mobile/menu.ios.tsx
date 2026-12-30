import { Button, Host, Menu as SystemMenu, Rectangle, Section, Toggle } from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  contentShape,
  frame,
  opacity,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { View } from "react-native";
import { withUniwind } from "uniwind";
import { shownSections, type MenuOption, type MenuProps } from "./menu.types.ts";

const Over = withUniwind(Host);

export function Menu({ label, sections, fill = false, children }: MenuProps) {
  return (
    <View className={fill ? "self-stretch" : "self-start"}>
      <View aria-hidden pointerEvents="none">
        {children(openedBySystem)}
      </View>
      <Over ignoreSafeArea="all" className="absolute inset-0">
        <SystemMenu
          modifiers={[accessibilityLabel(label)]}
          label={<Rectangle modifiers={unseen} />}
        >
          {shownSections(sections).map(({ key, title, options }) => (
            <Section key={key} title={title}>
              {options.map((option) => (
                <Item key={option.label} {...option} />
              ))}
            </Section>
          ))}
        </SystemMenu>
      </Over>
    </View>
  );
}

const unseen = [
  frame({ maxWidth: Infinity, maxHeight: Infinity }),
  opacity(0),
  contentShape(shapes.rectangle()),
];

const openedBySystem = () => undefined;

function Item({ label, selected, danger = false, onPress }: MenuOption) {
  if (selected !== undefined)
    return <Toggle label={label} isOn={selected} onIsOnChange={onPress} />;
  return <Button label={label} role={danger ? "destructive" : "default"} onPress={onPress} />;
}
