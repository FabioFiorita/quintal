import { useId } from "react";
import { Field, FieldDescription, FieldLabel } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";

export function TextField({
  label,
  value,
  onChange,
  type,
  autoComplete,
  description,
  invalid,
  errorId,
  focusOnMount,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type: "email" | "password" | "code" | "name";
  autoComplete: "email" | "current-password" | "new-password" | "one-time-code" | "name" | "off";
  description?: string;
  invalid?: boolean;
  errorId?: string;
  focusOnMount?: boolean;
}) {
  const id = useId();
  const describedBy = [description ? `${id}-description` : undefined, errorId]
    .filter((entry) => entry !== undefined)
    .join(" ");
  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        ref={focusOnMount ? (element: HTMLInputElement | null) => element?.focus() : undefined}
        id={id}
        type={type === "code" || type === "name" ? "text" : type}
        inputMode={type === "email" ? "email" : undefined}
        autoCapitalize={type === "code" ? "none" : undefined}
        spellCheck={type === "code" ? false : undefined}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy || undefined}
      />
      {description ? (
        <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      ) : null}
    </Field>
  );
}
