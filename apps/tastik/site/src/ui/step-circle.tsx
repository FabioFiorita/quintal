import { CheckIcon } from "lucide-react";

const circle = "relative flex size-5 shrink-0 items-center justify-center rounded-full border";
const fills = {
  empty: "border-input dark:bg-input/30",
  half: "border-primary dark:bg-input/30",
  full: "border-primary bg-primary text-primary-foreground",
} as const;

export type StepFill = keyof typeof fills;

function Fill({ fill }: { fill: StepFill }) {
  if (fill === "half") {
    return (
      <span className="absolute inset-0 overflow-hidden rounded-full">
        <span className="absolute inset-y-0 left-0 w-1/2 bg-primary" />
      </span>
    );
  }
  if (fill === "full") return <CheckIcon className="size-3.5" />;
  return null;
}

export function StepCircle({
  fill,
  label,
  onPress,
}: {
  fill: StepFill;
  label: string;
  onPress?: () => void;
}) {
  if (onPress === undefined) {
    return (
      <span role="img" aria-label={label} className={`${circle} ${fills[fill]}`}>
        <Fill fill={fill} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      className={`${circle} ${fills[fill]} outline-none after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50`}
    >
      <Fill fill={fill} />
    </button>
  );
}
