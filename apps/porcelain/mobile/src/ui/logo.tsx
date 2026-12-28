import { useThemeColors } from "@quintal/ui/mobile";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

export function Logo() {
  const [raised, edge, line, celadon] = useThemeColors([
    "--color-raised",
    "--color-edge",
    "--color-muted-foreground",
    "--color-celadon",
  ]);
  return (
    <View className="pb-2">
      <Svg width={52} height={52} viewBox="0 0 32 32" aria-hidden>
        <Path
          d="M8.5 .5h15a8 8 0 0 1 8 8v15a8 8 0 0 1-8 8h-15a8 8 0 0 1-8-8v-15a8 8 0 0 1 8-8z"
          fill={raised}
          stroke={edge}
        />
        <Path
          d="M16 4v6h-4.5v6H20v5.5h-4V28"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          stroke={line}
        />
        <Path d="M16 24.5V28" strokeWidth={2.2} strokeLinecap="round" stroke={celadon} />
        {[9.5, 16, 21.5].map((y) => (
          <Circle key={y} cx={16} cy={y} r={2.4} fill={line} />
        ))}
      </Svg>
    </View>
  );
}
