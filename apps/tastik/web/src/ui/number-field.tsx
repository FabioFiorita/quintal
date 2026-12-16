import { NumberInput, NumberInputControl } from "@ui-sdk/react/number-input";
import { useId } from "react";
import { Field, FieldLabel } from "@quintal/ui/shadcn/field";

export function NumberField({
  label,
  value,
  locale,
  min,
  max,
  invalid,
  amount,
  onValueChange,
}: {
  label: string;
  value: number | null;
  locale: string;
  min: number;
  max: number;
  invalid?: boolean;
  amount?: boolean;
  onValueChange: (value: number | null) => void;
}) {
  const id = useId();
  return (
    <Field data-invalid={invalid || undefined} className="w-36">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NumberInput
        value={value}
        locale={locale}
        min={min}
        max={max}
        step={0.001}
        format={{
          minimumFractionDigits: amount && locale === "pt-BR" ? 2 : 0,
          maximumFractionDigits: 3,
        }}
        onValueChange={(next) => onValueChange(next)}
      >
        <NumberInputControl
          id={id}
          aria-invalid={invalid || undefined}
          className="h-9 w-full rounded-4xl border border-input bg-input/30 px-3 text-right tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        />
      </NumberInput>
    </Field>
  );
}
