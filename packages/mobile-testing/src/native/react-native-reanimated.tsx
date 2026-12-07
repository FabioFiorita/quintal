import { useState, type ComponentType } from "react";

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
  const values = props();
  if (typeof (values as { transform?: unknown }).transform === "string") {
    throw new Error(
      "Reanimated on the phone refuses a text transform in animated props; animate the native matrix instead.",
    );
  }
  return values;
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

const Animated = { createAnimatedComponent };
export default Animated;
