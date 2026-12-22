import { View } from "react-native";
import Svg from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { DrawnStroke, useBeats } from "@quintal/ui/mobile";

const strokes = [347, 457, 567, 677];

export function Tally({ count, width = 88 }: { count: number; width?: number }) {
  const [ink, ochre] = useCSSVariable(["--color-foreground", "--color-selected"]).map((value) =>
    typeof value === "string" ? value : undefined,
  );

  return (
    <View aria-hidden>
      <Svg width={width} height={(width * 73) / 88} viewBox="220 270 584 484">
        {strokes.slice(0, count).map((x) => (
          <DrawnStroke
            key={x}
            x1={x}
            y1={300}
            x2={x}
            y2={724}
            stroke={ink}
            strokeWidth={60}
            delay={0}
            duration={250}
          />
        ))}
        {count > strokes.length ? (
          <DrawnStroke
            x1={252}
            y1={672}
            x2={772}
            y2={352}
            stroke={ochre}
            strokeWidth={68}
            delay={0}
            duration={400}
          />
        ) : null}
      </Svg>
    </View>
  );
}

export function TallyPicture() {
  return <Tally count={useBeats(strokes.length + 1, 160)} width={56} />;
}
