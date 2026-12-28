import { Progress } from "@quintal/ui/shadcn/progress";

export const Meter = ({ value, most, label }: { value: number; most: number; label: string }) => (
  <Progress
    aria-label={label}
    value={value}
    max={Math.max(1, most)}
    className="[&_[data-slot=progress-indicator]]:bg-celadon [&_[data-slot=progress-track]]:h-1 [&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-groove"
  />
);
