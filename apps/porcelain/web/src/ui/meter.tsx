import { Progress } from "@quintal/ui/shadcn/progress";
import { cn } from "cn";

export const Meter = ({
  value,
  most,
  label,
  size,
}: {
  value: number;
  most: number;
  label: string;
  size?: boolean;
}) => (
  <Progress
    aria-label={label}
    value={value}
    max={Math.max(1, most)}
    className={cn(
      "[&_[data-slot=progress-track]]:h-1 [&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-groove",
      size
        ? "[&_[data-slot=progress-indicator]]:bg-muted-foreground"
        : "[&_[data-slot=progress-indicator]]:bg-celadon",
    )}
  />
);
