import { NumberInput, NumberInputControl } from "@ui-sdk/react/number-input";
import { useState } from "react";

export function AmountInput({
  value,
  text,
  locale,
  label,
  min,
  max,
  onCommit,
}: {
  value: number;
  text: string;
  locale: string;
  label: string;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setEditing(true)}
        className="min-h-10 cursor-text rounded-lg px-2 text-right font-semibold hover:bg-control-hover"
      >
        {text}
      </button>
    );
  }
  return (
    <NumberInput
      defaultValue={value}
      locale={locale}
      min={min}
      max={max}
      step={0.01}
      format={{ maximumFractionDigits: 2 }}
      onValueCommit={(next) => {
        setEditing(false);
        if (next !== null && next !== value) onCommit(next);
      }}
    >
      <NumberInputControl
        ref={(element: HTMLInputElement | null) => {
          element?.focus();
          element?.select();
        }}
        aria-label={label}
        onBlur={() => setEditing(false)}
        className="min-h-10 w-32 rounded-lg bg-inset px-2 text-right font-semibold text-text"
      />
    </NumberInput>
  );
}
