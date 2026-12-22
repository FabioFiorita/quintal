import { NumberInput, NumberInputControl } from "@ui-sdk/react/number-input";
import { useState } from "react";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { amountDigits } from "./amount-digits.ts";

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
  const [editing, setEditing] = useState<{ value: number; onCommit: typeof onCommit }>();
  if (!editing) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setEditing({ value, onCommit })}
        className={buttonVariants({ variant: "ghost", className: "font-semibold tabular-nums" })}
      >
        {text}
      </button>
    );
  }
  return (
    <NumberInput
      defaultValue={editing.value}
      locale={locale}
      min={min}
      max={max}
      step={0.01}
      format={{ ...amountDigits(locale), maximumFractionDigits: 2 }}
      onValueCommit={(next) => {
        setEditing(undefined);
        if (next !== null && next !== editing.value) editing.onCommit(next);
      }}
    >
      <NumberInputControl
        ref={(element: HTMLInputElement | null) => {
          element?.focus();
          element?.select();
        }}
        aria-label={label}
        onBlur={() => setEditing(undefined)}
        className="h-9 w-32 rounded-4xl border border-input bg-input/30 px-3 text-right font-semibold tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </NumberInput>
  );
}
