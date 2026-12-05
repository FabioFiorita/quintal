import { useId } from "react";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@quintal/ui/shadcn/field";
import { RadioGroup, RadioGroupItem } from "@quintal/ui/shadcn/radio-group";

export function RadioChoice<Value extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; description?: string }[];
  onValueChange: (value: Value) => void;
}) {
  const id = useId();
  const described = options.some((option) => option.description !== undefined);
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const chosen = options.find((option) => option.value === next);
        if (chosen) onValueChange(chosen.value);
      }}
      className={described ? "grid gap-4" : "flex flex-wrap gap-x-5 gap-y-3"}
    >
      {options.map((option) => {
        const optionId = `${id}-${option.value.replaceAll(" ", "-")}`;
        return (
          <Field
            key={option.value}
            orientation="horizontal"
            className={described ? undefined : "w-fit"}
          >
            <RadioGroupItem
              value={option.value}
              id={optionId}
              aria-describedby={option.description ? `${optionId}-detail` : undefined}
            />
            {option.description ? (
              <FieldContent>
                <FieldLabel htmlFor={optionId}>{option.label}</FieldLabel>
                <FieldDescription id={`${optionId}-detail`}>{option.description}</FieldDescription>
              </FieldContent>
            ) : (
              <FieldLabel htmlFor={optionId}>{option.label}</FieldLabel>
            )}
          </Field>
        );
      })}
    </RadioGroup>
  );
}
