import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useCSSVariable } from "uniwind";

const corners = [
  "M4 40 V24 A20 20 0 0 1 24 4 H40",
  "M216 4 H232 A20 20 0 0 1 252 24 V40",
  "M252 168 V184 A20 20 0 0 1 232 204 H216",
  "M40 204 H24 A20 20 0 0 1 4 184 V168",
];

export function Viewfinder() {
  const color = useCSSVariable("--color-selected");
  return (
    <View className="absolute inset-0 items-center">
      <Svg width="100%" height="100%" viewBox="0 0 256 208">
        {corners.map((corner) => (
          <Path
            key={corner}
            d={corner}
            fill="none"
            stroke={typeof color === "string" ? color : undefined}
            strokeWidth={5}
            strokeLinecap="round"
          />
        ))}
      </Svg>
    </View>
  );
}
