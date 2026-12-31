import { RadioGroup, RadioGroupItem } from "@quintal/ui/shadcn/radio-group";
import { useId, type ReactNode } from "react";

export function ChoiceCards<Value extends string>({
  label,
  value,
  choices,
  disabled,
  onChange,
}: {
  label: string;
  value: Value;
  choices: readonly {
    readonly value: Value;
    readonly icon?: ReactNode;
    readonly title: string;
    readonly body?: string;
  }[];
  disabled?: boolean;
  onChange: (value: Value) => void;
}) {
  const id = useId();
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const chosen = choices.find((choice) => choice.value === next);
        if (chosen && chosen.value !== value) onChange(chosen.value);
      }}
      className="w-full gap-2"
    >
      {choices.map((choice) => (
        <label
          key={choice.value}
          htmlFor={`${id}-${choice.value}`}
          className="flex cursor-pointer gap-3 rounded-lg border bg-paper p-3.5 transition-[border-color,opacity] has-data-checked:border-foreground has-data-disabled:cursor-default has-data-disabled:opacity-60"
        >
          <RadioGroupItem id={`${id}-${choice.value}`} value={choice.value} className="mt-0.5" />
          <span className="flex-1">
            <span className="flex items-center gap-1.5 font-semibold wrap-anywhere [&_svg]:size-3.5">
              {choice.icon}
              {choice.title}
            </span>
            {choice.body ? (
              <span className="mt-1 block text-muted-foreground">{choice.body}</span>
            ) : null}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
