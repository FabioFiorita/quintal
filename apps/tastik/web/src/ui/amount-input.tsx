import { NumberInput, NumberInputControl } from "@ui-sdk/react/number-input";
import { useState } from "react";
import { buttonVariants } from "@quintal/ui/shadcn/button";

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
        className={buttonVariants({ variant: "ghost", className: "font-semibold tabular-nums" })}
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
        className="h-9 w-32 rounded-4xl border border-input bg-input/30 px-3 text-right font-semibold tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </NumberInput>
  );
}
