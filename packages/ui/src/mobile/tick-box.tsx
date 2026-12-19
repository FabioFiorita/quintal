import { View } from "react-native";
import { Icon } from "./icon.tsx";

const outlines = {
  soft: "border-input",
  strong: "border-muted-foreground",
  problem: "border-destructive",
} as const;

export function TickBox({
  ticked,
  round = false,
  outline = "soft",
}: {
  ticked: boolean;
  round?: boolean;
  outline?: keyof typeof outlines;
}) {
  return (
    <View
      className={`size-6 items-center justify-center border-2 ${round ? "rounded-full" : "rounded-md"} ${ticked ? "border-selected bg-selected" : outlines[outline]}`}
    >
      {ticked ? <Icon name="check" size={14} bold tone="onSelected" /> : null}
    </View>
  );
}
