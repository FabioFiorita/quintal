import { Button, Host, Menu as SystemMenu, RNHostView, Section, Toggle } from "@expo/ui/swift-ui";
import { accessibilityLabel } from "@expo/ui/swift-ui/modifiers";
import { View } from "react-native";
import { withUniwind } from "uniwind";
import { shownSections, type MenuOption, type MenuProps } from "./menu.types.ts";

const Area = withUniwind(Host);

export function Menu({ label, sections, fill = false, children }: MenuProps) {
  return (
    <Area ignoreSafeArea="all" className={fill ? "self-stretch" : "self-start"}>
      <SystemMenu
        modifiers={[accessibilityLabel(label)]}
        label={
          <RNHostView matchContents boundedByHost>
            <View accessibilityElementsHidden>{children(openedBySystem)}</View>
          </RNHostView>
        }
      >
        {shownSections(sections).map(({ key, title, options }) => (
          <Section key={key} title={title}>
            {options.map((option) => (
              <Item key={option.label} {...option} />
            ))}
          </Section>
        ))}
      </SystemMenu>
    </Area>
  );
}

const openedBySystem = () => undefined;

function Item({ label, selected, danger = false, onPress }: MenuOption) {
  if (selected !== undefined)
    return <Toggle label={label} isOn={selected} onIsOnChange={onPress} />;
  return <Button label={label} role={danger ? "destructive" : "default"} onPress={onPress} />;
}
