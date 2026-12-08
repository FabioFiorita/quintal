import { View } from "react-native";
import Svg from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { DrawnStroke } from "@quintal/ui/mobile";

const strokes = [347, 457, 567, 677];
const every = 300;

export function TallyDrawing() {
  const [ink, ochre] = useCSSVariable(["--color-foreground", "--color-selected"]).map((value) =>
    typeof value === "string" ? value : undefined,
  );

  return (
    <View aria-hidden>
      <Svg width={88} height={73} viewBox="220 270 584 484">
        {strokes.map((x, index) => (
          <DrawnStroke
            key={x}
            x1={x}
            y1={300}
            x2={x}
            y2={724}
            stroke={ink}
            strokeWidth={60}
            delay={index * every}
            duration={250}
          />
        ))}
        <DrawnStroke
          x1={252}
          y1={672}
          x2={772}
          y2={352}
          stroke={ochre}
          strokeWidth={68}
          delay={strokes.length * every}
          duration={400}
        />
      </Svg>
    </View>
  );
}
