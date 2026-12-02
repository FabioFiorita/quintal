import { Input } from "@ui-sdk/react/input";

export function TextInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <Input
      className="min-h-12 flex-1 rounded-control bg-inset px-4 text-[16px] leading-none text-text placeholder:text-text-quiet"
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
    />
  );
}
