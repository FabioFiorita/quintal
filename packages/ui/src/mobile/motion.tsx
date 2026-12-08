import { useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  FadeInLeft,
  FadeInUp,
  FadeOut,
  useAnimatedProps,
  useReducedMotion as useSystemReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import Svg, { G, Line, type GProps } from "react-native-svg";
import { useOnOpening } from "../ui/hooks/use-on-opening.ts";
import { useRenderAgainAt } from "../ui/hooks/use-render-again-at.ts";

const AnimatedLine = Animated.createAnimatedComponent(Line);
type NativeGroupProps = GProps & { matrix?: number[] };
const AnimatedGroup = Animated.createAnimatedComponent(G as ComponentType<NativeGroupProps>);

export function useReducedMotion(): boolean {
  return useSystemReducedMotion();
}

function useProgress(
  delay: number,
  duration: number,
  easing: (value: number) => number,
  held = false,
) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  useOnOpening(!reduced && !held, () => {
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
  apart?: boolean;
}

export function Hug({ left, right, width, height, viewBox, delay = 0, apart = false }: HugProps) {
  const progress = useProgress(delay, 700, Easing.out(Easing.back(1.6)), apart);
  const spread = viewBox.width * 0.16;
  const centreX = viewBox.width / 2;
  const centreY = viewBox.height / 2;
  const leftProps = useAnimatedProps(() => {
    const away = 1 - progress.get();
    return { matrix: swungOut(-spread * away, -14 * away, centreX, centreY) };
  });
  const rightProps = useAnimatedProps(() => {
    const away = 1 - progress.get();
    return { matrix: swungOut(spread * away, 14 * away, centreX, centreY) };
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

export type EnterFrom = "below" | "above" | "start" | "small";

const entrances = {
  below: FadeInDown,
  above: FadeInUp,
  start: FadeInLeft,
  small: ZoomIn,
} as const;

export interface EnterProps {
  children: ReactNode;
  delay?: number;
  from?: EnterFrom;
  duration?: number;
  spring?: boolean;
}

export function Enter({
  children,
  delay = 0,
  from = "below",
  duration = 420,
  spring = false,
}: EnterProps) {
  const reduced = useReducedMotion();
  const builder = entrances[from].delay(delay);
  return (
    <Animated.View
      entering={reduced ? undefined : spring ? builder.springify() : builder.duration(duration)}
    >
      {children}
    </Animated.View>
  );
}

export function Rise({ children, order = 0 }: { children: ReactNode; order?: number }) {
  return (
    <Enter delay={order * 80} from="below">
      {children}
    </Enter>
  );
}

export function Exit({ children, pop = false }: { children: ReactNode; pop?: boolean }) {
  const reduced = useReducedMotion();
  const leaving = pop ? ZoomOut.duration(260) : FadeOut.duration(260);
  return <Animated.View exiting={reduced ? undefined : leaving}>{children}</Animated.View>;
}

const subscribeNever = () => () => {};

export function useBeats(count: number, every: number) {
  const reduced = useReducedMotion();
  const [from] = useState(() => Date.now());
  const beat = useSyncExternalStore(subscribeNever, () =>
    Math.min(count, Math.floor((Date.now() - from) / every)),
  );
  useRenderAgainAt(reduced || beat >= count ? null : from + (beat + 1) * every);
  return reduced ? count : beat;
}

export function useLoop(every: number) {
  const reduced = useReducedMotion();
  const [from] = useState(() => Date.now());
  const round = useSyncExternalStore(subscribeNever, () => Math.floor((Date.now() - from) / every));
  useRenderAgainAt(reduced ? null : from + (round + 1) * every);
  return reduced ? 0 : round;
}
