import type { ComponentType, ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  FadeInLeft,
  FadeIn,
  FadeInUp,
  FadeOut,
  ReduceMotion,
  type SharedValue,
  SlideInLeft,
  SlideOutLeft,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion as useSystemReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import Svg, { G, Line, type GProps } from "react-native-svg";
import { withUniwind } from "uniwind";
import { useBeatsUnless, useLoopUnless } from "../ui/hooks/use-beats.ts";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";

const AnimatedLine = Animated.createAnimatedComponent(Line);
type NativeGroupProps = GProps & { matrix?: number[] };
const AnimatedGroup = Animated.createAnimatedComponent(G as ComponentType<NativeGroupProps>);

function useReducedMotion(): boolean {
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
  useWhenReady(reduced || held ? undefined : "moving", () => {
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
  const room = 0.2;
  const margin = viewBox.width * room;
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
      <Svg
        width={width * (1 + 2 * room)}
        height={height}
        viewBox={`${-margin} 0 ${viewBox.width + 2 * margin} ${viewBox.height}`}
      >
        <AnimatedGroup animatedProps={leftProps}>{left}</AnimatedGroup>
        <AnimatedGroup animatedProps={rightProps}>{right}</AnimatedGroup>
      </Svg>
    </View>
  );
}

function useSwipeActionProps(progress: SharedValue<number>) {
  const reduced = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const amount = Math.min(1, Math.max(0, progress.get()));
    return { opacity: reduced && amount > 0 ? 1 : amount };
  });
  return { style };
}

export function SwipeActions({
  progress,
  children,
}: {
  progress: SharedValue<number>;
  children: ReactNode;
}) {
  const props = useSwipeActionProps(progress);
  return <Animated.View {...props}>{children}</Animated.View>;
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

export function useBeats(count: number, every: number) {
  return useBeatsUnless(useReducedMotion(), count, every);
}

export function useLoop(every: number) {
  return useLoopUnless(useReducedMotion(), every);
}

function useFilledProps(done: boolean, expected: number) {
  const filled = useSharedValue(0);
  useWhenReady(done ? "done" : "waiting", (phase) => {
    filled.set(
      withTiming(phase === "done" ? 1 : 0.94, {
        duration: phase === "done" ? 250 : expected * 2,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.Never,
      }),
    );
  });
  const style = useAnimatedStyle(() => ({ width: `${filled.get() * 100}%`, height: "100%" }));
  return { style };
}

export function WaitingBar({
  label,
  expected,
  done = false,
  onMuted = false,
}: {
  label: string;
  expected: number;
  done?: boolean;
  onMuted?: boolean;
}) {
  const props = useFilledProps(done, expected);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: !done }}
      className={`h-2.5 self-stretch overflow-hidden rounded-full ${onMuted ? "bg-selected/20" : "bg-muted"}`}
    >
      <Animated.View {...props}>
        <View className="h-full rounded-full bg-selected" />
      </Animated.View>
    </View>
  );
}

function useBackAndForth(duration: number) {
  const reduced = useReducedMotion();
  const position = useSharedValue(0);
  useWhenReady(reduced ? undefined : "moving", () => {
    position.set(
      withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
  });
  return position;
}

function useScanProps() {
  const position = useBackAndForth(1500);
  const style = useAnimatedStyle(() => ({
    position: "absolute" as const,
    left: 0,
    right: 0,
    top: `${position.get() * 100}%` as const,
  }));
  return { style };
}

export function ScanLine() {
  const reduced = useReducedMotion();
  const props = useScanProps();
  return reduced ? null : (
    <Animated.View {...props}>
      <View aria-hidden className="-mt-6 h-12 justify-center bg-selected/20">
        <View className="h-1 bg-selected" />
      </View>
    </Animated.View>
  );
}

function usePulseProps() {
  const position = useBackAndForth(700);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + position.get() * 0.12 }] }));
  return { style };
}

export function Pulse({ children }: { children: ReactNode }) {
  const props = usePulseProps();
  return <Animated.View {...props}>{children}</Animated.View>;
}
const AnimatedPanel = withUniwind(Animated.View);

export function SideDrawer({
  open,
  backdrop,
  children,
}: {
  open: boolean;
  backdrop: ReactNode;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <View pointerEvents="box-none" className="absolute inset-0 overflow-hidden">
      {open ? (
        <>
          <AnimatedPanel
            className="absolute inset-0"
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(200)}
          >
            {backdrop}
          </AnimatedPanel>
          <AnimatedPanel
            className="absolute inset-y-0 left-0 w-80"
            entering={reduced ? FadeIn.duration(200) : SlideInLeft.duration(260)}
            exiting={reduced ? FadeOut.duration(200) : SlideOutLeft.duration(200)}
          >
            {children}
          </AnimatedPanel>
        </>
      ) : null}
    </View>
  );
}
