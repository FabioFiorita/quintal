import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";

export function ChoiceGrid<Value extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; content: ReactNode }[];
  onValueChange: (value: Value) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      deselectable={false}
      variant="outline"
      spacing={1}
      className="flex-wrap"
      onValueChange={(next) => {
        const chosen = options.find((option) => option.value === next[0]);
        if (chosen) onValueChange(chosen.value);
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          aria-label={option.label}
          title={option.label}
          size="lg"
        >
          {option.content}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
