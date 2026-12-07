import { motion } from "motion/react";

const strokes = [347, 457, 567, 677];

function drawn(delay: number, duration: number) {
  return {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: {
      pathLength: { delay, duration, ease: "easeOut" },
      opacity: { delay, duration: 0.01 },
    },
  } as const;
}

export function TallyDrawing() {
  return (
    <svg aria-hidden="true" viewBox="220 270 584 484" className="h-16 w-auto self-start">
      {strokes.map((x, index) => (
        <motion.line
          key={x}
          x1={x}
          y1={300}
          x2={x}
          y2={724}
          className="stroke-foreground"
          strokeWidth={60}
          strokeLinecap="round"
          {...drawn(index * 0.3, 0.25)}
        />
      ))}
      <motion.line
        x1={252}
        y1={672}
        x2={772}
        y2={352}
        className="stroke-selected"
        strokeWidth={68}
        strokeLinecap="round"
        {...drawn(strokes.length * 0.3, 0.4)}
      />
    </svg>
  );
}
