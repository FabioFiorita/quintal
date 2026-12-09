import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";

const strokes = [347, 457, 567, 677];

function drawn(whole: boolean, delay: number, duration: number) {
  if (whole) return {};
  return {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: {
      pathLength: { delay, duration, ease: "easeOut" },
      opacity: { delay, duration: 0.01 },
    },
  } as const;
}

export function Tally({
  count,
  every,
  className,
}: {
  count: number;
  every?: number;
  className?: string;
}) {
  const whole = useReducedMotion() === true;
  const gap = every ?? 0;
  return (
    <svg aria-hidden="true" viewBox="220 270 584 484" className={cn("w-auto", className)}>
      {strokes.slice(0, count).map((x, index) => (
        <motion.line
          key={x}
          x1={x}
          y1={300}
          x2={x}
          y2={724}
          className="stroke-foreground"
          strokeWidth={60}
          strokeLinecap="round"
          {...drawn(whole, index * gap, 0.25)}
        />
      ))}
      {count > strokes.length ? (
        <motion.line
          x1={252}
          y1={672}
          x2={772}
          y2={352}
          className="stroke-selected"
          strokeWidth={68}
          strokeLinecap="round"
          {...drawn(whole, strokes.length * gap, 0.4)}
        />
      ) : null}
    </svg>
  );
}

export function TallyDrawing() {
  return <Tally count={strokes.length + 1} every={0.3} className="h-16 self-start" />;
}
