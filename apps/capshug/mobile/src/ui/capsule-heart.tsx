import Svg, { Circle, Line } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { Hug } from "@quintal/ui/mobile";

const width = 580;
const height = 430;
const thickness = 280;
const meeting = { x: 290, y: 290 };
const shown = { width: 150, height: 111 };

interface CapsuleProps {
  lobe: { x: number; y: number };
  cap: string | undefined;
  body: string | undefined;
}

function Capsule({ lobe, cap, body }: CapsuleProps) {
  const middle = { x: (lobe.x + meeting.x) / 2, y: (lobe.y + meeting.y) / 2 };
  return (
    <Svg width={shown.width} height={shown.height} viewBox={`0 0 ${width} ${height}`}>
      <Line
        x1={lobe.x}
        y1={lobe.y}
        x2={middle.x}
        y2={middle.y}
        stroke={cap}
        strokeWidth={thickness}
        strokeLinecap="round"
      />
      <Line
        x1={middle.x}
        y1={middle.y}
        x2={meeting.x}
        y2={meeting.y}
        stroke={body}
        strokeWidth={thickness}
      />
      <Circle cx={meeting.x} cy={meeting.y} r={thickness / 2} fill={body} />
    </Svg>
  );
}

export function CapsuleHeart() {
  const [cap, left, right] = useCSSVariable([
    "--color-primary",
    "--color-medicine-violet",
    "--color-accent",
  ]).map((value) => (typeof value === "string" ? value : undefined));

  return (
    <Hug
      width={shown.width}
      height={shown.height}
      left={<Capsule lobe={{ x: 140, y: 140 }} cap={cap} body={left} />}
      right={<Capsule lobe={{ x: 440, y: 140 }} cap={cap} body={right} />}
    />
  );
}
