import { useThemeColors } from "@quintal/ui/mobile";
import Svg, { Circle, Path } from "react-native-svg";

export function StatusMark({
  mark,
  size = 18,
}: {
  mark: "unchecked" | "right" | "alert";
  size?: number;
}) {
  const [celadon, amber, empty, paper] = useThemeColors([
    "--color-celadon",
    "--color-amber",
    "--color-input",
    "--color-card",
  ]);
  const color = { right: celadon, alert: amber, unchecked: empty }[mark];
  const full = mark !== "unchecked";
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <Circle cx={10} cy={10} r={10} fill={full ? color : paper} />
      {full ? null : (
        <Circle cx={10} cy={10} r={8.6} strokeWidth={2.2} stroke={color} fill="none" />
      )}
      {full ? (
        <Path
          d={mark === "right" ? "M5.8 10.4 8.7 13.2 14.3 7.2" : "M10 5.2v5.6M10 14.3v.2"}
          stroke={paper}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : null}
    </Svg>
  );
}
