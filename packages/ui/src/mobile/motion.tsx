import type { ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion as useSystemReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { Line } from "react-native-svg";
import { useOnOpening } from "../ui/hooks/use-on-opening.ts";

const AnimatedLine = Animated.createAnimatedComponent(Line);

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

export function DrawnStroke({ x1, y1, x2, y2, stroke, strokeWidth, delay, duration }: DrawnStrokeProps) {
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

export interface HugProps {
  left: ReactNode;
  right: ReactNode;
  width: number;
  height: number;
  delay?: number;
}

export function Hug({ left, right, width, height, delay = 0 }: HugProps) {
  const progress = useProgress(delay, 700, Easing.out(Easing.back(1.6)));
  const apart = width * 0.16;
  const leftStyle = useAnimatedStyle(() => {
    const away = 1 - progress.get();
    return { transform: [{ translateX: -apart * away }, { rotate: `${-14 * away}deg` }] };
  });
  const rightStyle = useAnimatedStyle(() => {
    const away = 1 - progress.get();
    return { transform: [{ translateX: apart * away }, { rotate: `${14 * away}deg` }] };
  });
  const layer = { position: "absolute", top: 0, left: 0, width, height } as const;
  return (
    <View aria-hidden style={{ width, height }}>
      <Animated.View style={[layer, leftStyle]}>{left}</Animated.View>
      <Animated.View style={[layer, rightStyle]}>{right}</Animated.View>
    </View>
  );
}
