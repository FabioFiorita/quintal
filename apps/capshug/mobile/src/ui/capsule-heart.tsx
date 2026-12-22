import { View } from "react-native";
import { Line, Path } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { Hug } from "@quintal/ui/mobile";

const box = { width: 580, height: 430 };
const thickness = 280;
const meeting = { x: 290, y: 290 };

function halfCapsule(seam: { x: number; y: number }) {
  const length = Math.hypot(meeting.x - seam.x, meeting.y - seam.y);
  const radius = thickness / 2;
  const across = {
    x: ((meeting.y - seam.y) / length) * radius,
    y: ((seam.x - meeting.x) / length) * radius,
  };
  return [
    `M${seam.x + across.x} ${seam.y + across.y}`,
    `L${meeting.x + across.x} ${meeting.y + across.y}`,
    `A${radius} ${radius} 0 0 1 ${meeting.x - across.x} ${meeting.y - across.y}`,
    `L${seam.x - across.x} ${seam.y - across.y}Z`,
  ].join(" ");
}

function Capsule({
  lobe,
  cap,
  body,
}: {
  lobe: { x: number; y: number };
  cap: string | undefined;
  body: string | undefined;
}) {
  const middle = { x: (lobe.x + meeting.x) / 2, y: (lobe.y + meeting.y) / 2 };
  return (
    <>
      <Line
        x1={lobe.x}
        y1={lobe.y}
        x2={middle.x}
        y2={middle.y}
        stroke={cap}
        strokeWidth={thickness}
        strokeLinecap="round"
      />
      <Path d={halfCapsule(middle)} fill={body} />
    </>
  );
}

export function CapsuleHeart({
  width = 150,
  delay = 0,
  apart = false,
}: {
  width?: number;
  delay?: number;
  apart?: boolean;
}) {
  const [cap, left, right] = useCSSVariable([
    "--color-primary",
    "--color-medicine-violet",
    "--color-accent",
  ]).map((value) => (typeof value === "string" ? value : undefined));

  return (
    <View className="items-center" style={{ width }}>
      <Hug
        width={width}
        height={Math.round((width * box.height) / box.width)}
        viewBox={box}
        delay={delay}
        apart={apart}
        left={<Capsule lobe={{ x: 140, y: 140 }} cap={cap} body={left} />}
        right={<Capsule lobe={{ x: 440, y: 140 }} cap={cap} body={right} />}
      />
    </View>
  );
}
