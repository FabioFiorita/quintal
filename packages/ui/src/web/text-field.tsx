import { useId, type Ref } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";

const focus = (element: HTMLInputElement | null) => element?.focus();

export function TextField({
  label,
  value,
  onChange,
  type,
  autoComplete,
  description,
  placeholder,
  error,
  focusOnMount,
  ref,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type: "email" | "password" | "code" | "name" | "url";
  autoComplete: "email" | "current-password" | "new-password" | "one-time-code" | "name" | "off";
  description?: string | undefined;
  placeholder?: string | undefined;
  error?: string | undefined;
  focusOnMount?: boolean;
  ref?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const invalid = error !== undefined || undefined;
  const describedBy = [
    description ? `${id}-description` : undefined,
    invalid ? `${id}-error` : undefined,
  ]
    .filter((entry) => entry !== undefined)
    .join(" ");
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        ref={focusOnMount ? focus : ref}
        id={id}
        type={type === "code" || type === "name" ? "text" : type}
        inputMode={type === "email" || type === "url" ? type : undefined}
        autoCapitalize={type === "code" ? "none" : undefined}
        spellCheck={type === "code" ? false : undefined}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        aria-invalid={invalid}
        aria-describedby={describedBy || undefined}
      />
      {description ? (
        <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      ) : null}
      {invalid ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </Field>
  );
}
