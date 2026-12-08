import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

export interface Choice<Value extends string> {
  value: Value;
  label: string;
  icon: LucideIcon;
}

export function ChoiceChips<Value extends string>({
  label,
  choices,
  value,
  onChoose,
}: {
  label: string;
  choices: readonly Choice<Value>[];
  value: Value;
  onChoose: (value: Value) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {choices.map((choice) => {
        const Icon = choice.icon;
        const chosen = choice.value === value;
        return (
          <button
            key={choice.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => {
              if (!chosen) onChoose(choice.value);
            }}
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-sm font-semibold text-card-foreground transition-[background-color,border-color,color,scale] duration-200 ease-(--ease-settle) hover:border-foreground/25 hover:bg-muted active:scale-[0.97]",
              chosen &&
                "border-primary bg-primary/10 text-selected ring-1 ring-primary hover:border-primary hover:bg-primary/10",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}
