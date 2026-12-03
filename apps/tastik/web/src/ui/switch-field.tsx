import { useId } from "react";
import { Field, FieldLabel } from "./shadcn/field.tsx";
import { Switch } from "./shadcn/switch.tsx";

export function SwitchField({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal" className="w-fit">
      <Switch id={id} checked={checked} onCheckedChange={(next) => onCheckedChange(next)} />
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
    </Field>
  );
}
