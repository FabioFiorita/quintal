import { TextField } from "@quintal/ui/mobile";
import { useState } from "react";
import { readDate, readTime, writeDate, writeTime } from "./dates.ts";
import { useLanguage } from "./language.ts";
import { unreadable, type Typed } from "./typed.ts";

interface TypedFieldProps<Value extends string> {
  label: string;
  value: Typed<Value>;
  onChange: (value: Typed<Value>) => void;
  error?: string;
  hideLabel?: boolean;
}

function TypedField<Value extends string>({
  label,
  value,
  onChange,
  error,
  hideLabel,
  write,
  read,
}: TypedFieldProps<Value> & {
  write: (value: Value) => string;
  read: (text: string) => Value | null;
}) {
  const [text, setText] = useState(() =>
    value === null || value === unreadable ? "" : write(value),
  );
  const typed = (entry: string): Typed<Value> =>
    entry.trim() === "" ? null : (read(entry) ?? unreadable);
  const shown =
    typed(text) === value || value === unreadable ? text : value === null ? "" : write(value);
  return (
    <TextField
      label={label}
      value={shown}
      onChange={(entry) => {
        setText(entry);
        onChange(typed(entry));
      }}
      keyboard="decimal"
      error={error}
      hideLabel={hideLabel}
    />
  );
}

export function DateField(props: TypedFieldProps<string>) {
  const { locale } = useLanguage();
  return (
    <TypedField
      {...props}
      write={(date) => writeDate(date, locale)}
      read={(text) => readDate(text, locale)}
    />
  );
}

export function TimeField(props: TypedFieldProps<string>) {
  const { locale } = useLanguage();
  return <TypedField {...props} write={(time) => writeTime(time, locale)} read={readTime} />;
}
