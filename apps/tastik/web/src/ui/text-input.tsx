import { Input } from "@ui-sdk/react/input";

export function TextInput({
  value,
  onChange,
  placeholder,
  label,
  invalid,
  description,
  focusOnMount,
  type,
  autoComplete,
  inputMode,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
  invalid?: boolean;
  description?: string;
  focusOnMount?: boolean;
  type?: "text" | "email";
  autoComplete?: "off" | "email" | "one-time-code";
  inputMode?: "text" | "email" | "numeric";
}) {
  return (
    <Input
      ref={focusOnMount ? (element: HTMLInputElement | null) => element?.focus() : undefined}
      className="min-h-12 w-full flex-1 rounded-control bg-inset px-4 text-[16px] leading-none text-text placeholder:text-text-quiet aria-invalid:ring-2 aria-invalid:ring-accent"
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-description={description}
      type={type ?? "text"}
      autoComplete={autoComplete ?? "off"}
      inputMode={inputMode}
    />
  );
}
