import { useState, type ComponentType, type ReactNode } from "react";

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

export function withRepeat(timing: Timing, _times?: number, _reverse?: boolean): Timing {
  return timing;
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

export function useAnimatedStyle<Style>(style: () => Style) {
  return style();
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

export const ReduceMotion = { Never: "never", Always: "always", System: "system" } as const;

const identity = (value: number) => value;

export const Easing = {
  cubic: identity,
  quad: identity,
  inOut: (easing: (value: number) => number) => easing,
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

class Movement {
  readonly name: string;

  readonly steps: readonly string[];

  constructor(name: string, steps: readonly string[] = []) {
    this.name = name;
    this.steps = steps;
  }

  delay(milliseconds: number) {
    return new Movement(this.name, [...this.steps, `delay ${milliseconds}`]);
  }

  duration(milliseconds: number) {
    return new Movement(this.name, [...this.steps, `duration ${milliseconds}`]);
  }

  springify() {
    return new Movement(this.name, [...this.steps, "spring"]);
  }

  describe() {
    return [this.name, ...this.steps].join(", ");
  }
}

export const FadeIn = new Movement("FadeIn");
export const SlideInLeft = new Movement("SlideInLeft");
export const SlideOutLeft = new Movement("SlideOutLeft");
export const FadeInDown = new Movement("FadeInDown");
export const FadeInUp = new Movement("FadeInUp");
export const FadeInLeft = new Movement("FadeInLeft");
export const ZoomIn = new Movement("ZoomIn");
export const FadeOut = new Movement("FadeOut");
export const ZoomOut = new Movement("ZoomOut");

function AnimatedView({
  style,
  entering,
  exiting,
  children,
}: {
  style?: { opacity?: number };
  entering?: Movement;
  exiting?: Movement;
  children?: ReactNode;
}) {
  return (
    <div style={style} data-entering={entering?.describe()} data-exiting={exiting?.describe()}>
      {children}
    </div>
  );
}

const Animated = { createAnimatedComponent, View: AnimatedView };
export default Animated;
