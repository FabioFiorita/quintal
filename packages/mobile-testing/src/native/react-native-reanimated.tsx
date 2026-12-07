import { useState, type ComponentType, type ReactNode } from "react";

// Reanimated stand-in for the phone browser tests: every animation lands on its end value at
// once, and each timing it was asked for is recorded so a test can check the order of a drawing.

export interface RecordedTiming {
  to: number;
  delay: number;
  duration: number;
}

let reduced = false;
export const recordedTimings: RecordedTiming[] = [];

export function setReducedMotion(value: boolean) {
  reduced = value;
}

export function forgetRecordedTimings() {
  recordedTimings.length = 0;
}

export function useReducedMotion() {
  return reduced;
}

interface Timing {
  to: number;
  duration: number;
  delay: number;
}

export function withTiming(to: number, config: { duration?: number } = {}): Timing {
  return { to, duration: config.duration ?? 300, delay: 0 };
}

export function withDelay(delay: number, timing: Timing): Timing {
  return { ...timing, delay: timing.delay + delay };
}

export function useSharedValue<Value>(initial: Value) {
  const [value, setValue] = useState(initial);
  return {
    get: () => value,
    set: (next: Value | Timing) => {
      if (typeof next === "object" && next !== null && "to" in next) {
        recordedTimings.push(next);
        setValue(next.to as Value);
      } else setValue(next);
    },
  };
}

export function useAnimatedProps<Props>(props: () => Props) {
  return props();
}

export function useAnimatedStyle<Style>(style: () => Style) {
  return style();
}

const identity = (value: number) => value;

export const Easing = {
  cubic: identity,
  out: (easing: (value: number) => number) => easing,
  back: (_overshoot?: number) => identity,
};

export function createAnimatedComponent<Props extends object>(Component: ComponentType<Props>) {
  return function AnimatedComponent({
    animatedProps,
    ...props
  }: Props & { animatedProps?: Partial<Props> }) {
    return <Component {...(props as Props)} {...animatedProps} />;
  };
}

function AnimatedView({ children, style }: { children?: ReactNode; style?: unknown }) {
  return <div data-style={JSON.stringify(style)}>{children}</div>;
}

const Animated = { View: AnimatedView, createAnimatedComponent };
export default Animated;
