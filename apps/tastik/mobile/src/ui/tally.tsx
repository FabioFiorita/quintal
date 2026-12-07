import { View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { useDrawnInTurn } from "@quintal/ui/mobile";

const strokes = [347, 457, 567, 677];
const marks = strokes.length + 1;

export function TallyDrawing() {
  const [ink, ochre] = useCSSVariable(["--color-foreground", "--color-selected"]).map((value) =>
    typeof value === "string" ? value : undefined,
  );
  const drawn = useDrawnInTurn(marks, 300);

  return (
    <View aria-hidden>
      <Svg width={88} height={73} viewBox="220 270 584 484">
        {strokes.slice(0, drawn).map((x) => (
          <Line
            key={x}
            x1={x}
            y1={300}
            x2={x}
            y2={724}
            stroke={ink}
            strokeWidth={60}
            strokeLinecap="round"
          />
        ))}
        {drawn === marks ? (
          <Line
            x1={252}
            y1={672}
            x2={772}
            y2={352}
            stroke={ochre}
            strokeWidth={68}
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
    </View>
  );
}
