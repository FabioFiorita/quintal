import { useId } from "react";
import { Field, FieldLabel } from "@quintal/ui/shadcn/field";
import { RadioGroup, RadioGroupItem } from "@quintal/ui/shadcn/radio-group";

export function RadioChoice<Value extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onValueChange: (value: Value) => void;
}) {
  const id = useId();
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const chosen = options.find((option) => option.value === next);
        if (chosen) onValueChange(chosen.value);
      }}
      className="flex flex-wrap gap-x-5 gap-y-3"
    >
      {options.map((option) => (
        <Field key={option.value} orientation="horizontal" className="w-fit">
          <RadioGroupItem value={option.value} id={`${id}-${option.value}`} />
          <FieldLabel htmlFor={`${id}-${option.value}`}>{option.label}</FieldLabel>
        </Field>
      ))}
    </RadioGroup>
  );
}
