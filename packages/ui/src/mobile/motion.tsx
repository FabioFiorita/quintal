import type { ComponentType, ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion as useSystemReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Line, type GProps } from "react-native-svg";
import { useOnOpening } from "../ui/hooks/use-on-opening.ts";

const AnimatedLine = Animated.createAnimatedComponent(Line);
type NativeGroupProps = GProps & { matrix?: number[] };
const AnimatedGroup = Animated.createAnimatedComponent(G as ComponentType<NativeGroupProps>);

export function useReducedMotion(): boolean {
  return useSystemReducedMotion();
}

function useProgress(delay: number, duration: number, easing: (value: number) => number) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  useOnOpening(!reduced, () => {
    progress.set(withDelay(delay, withTiming(1, { duration, easing })));
  });
  return progress;
}

export interface DrawnStrokeProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string | undefined;
  strokeWidth: number;
  delay: number;
  duration: number;
}

export function DrawnStroke({
  x1,
  y1,
  x2,
  y2,
  stroke,
  strokeWidth,
  delay,
  duration,
}: DrawnStrokeProps) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const progress = useProgress(delay, duration, Easing.out(Easing.cubic));
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.get()),
    strokeOpacity: progress.get() > 0 ? 1 : 0,
  }));
  return (
    <AnimatedLine
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeDasharray={[length, length]}
      animatedProps={animatedProps}
    />
  );
}

function swungOut(shift: number, degrees: number, centreX: number, centreY: number) {
  "worklet";
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [
    cos,
    sin,
    -sin,
    cos,
    centreX - cos * centreX + sin * centreY + shift,
    centreY - sin * centreX - cos * centreY,
  ];
}

export interface HugProps {
  left: ReactNode;
  right: ReactNode;
  width: number;
  height: number;
  viewBox: { width: number; height: number };
  delay?: number;
}

export function Hug({ left, right, width, height, viewBox, delay = 0 }: HugProps) {
  const progress = useProgress(delay, 700, Easing.out(Easing.back(1.6)));
  const apart = viewBox.width * 0.16;
  const centreX = viewBox.width / 2;
  const centreY = viewBox.height / 2;
  const leftProps = useAnimatedProps(() => {
    const away = 1 - progress.get();
    return { matrix: swungOut(-apart * away, -14 * away, centreX, centreY) };
  });
  const rightProps = useAnimatedProps(() => {
    const away = 1 - progress.get();
    return { matrix: swungOut(apart * away, 14 * away, centreX, centreY) };
  });
  return (
    <View aria-hidden>
      <Svg width={width} height={height} viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}>
        <AnimatedGroup animatedProps={leftProps}>{left}</AnimatedGroup>
        <AnimatedGroup animatedProps={rightProps}>{right}</AnimatedGroup>
      </Svg>
    </View>
  );
}
