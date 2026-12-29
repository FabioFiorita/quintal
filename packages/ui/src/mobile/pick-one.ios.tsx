import type { PickProps } from "./choice.types.ts";
import { SelectField } from "./select-field.tsx";

export function PickOne<Value extends string>({
  label,
  options,
  value,
  onChange,
}: PickProps<Value>) {
  return (
    <SelectField
      label={label}
      shown={options.find((option) => option.value === value)?.label ?? ""}
      sections={[
        {
          key: label,
          options: options.map((option) => ({
            label: option.label,
            selected: option.value === value,
            onPress: () => onChange(option.value),
          })),
        },
      ]}
    />
  );
}
