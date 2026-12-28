import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";
import { cn } from "cn";

export function Segments<Value extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
}: {
  label: string;
  value: Value;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      disabled={disabled}
      onValueChange={([next]) => {
        const chosen = options.find((option) => option.value === next);
        if (chosen) onChange(chosen.value);
      }}
      spacing={0}
      className={cn(
        "h-8 shrink-0 gap-0.5 rounded-lg bg-pick p-0.5 transition-opacity data-disabled:opacity-60",
        className,
      )}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="h-7 min-w-0 flex-auto rounded-md px-3 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-raised aria-pressed:text-foreground aria-pressed:shadow-key dark:aria-pressed:bg-edge/70"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
