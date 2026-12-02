import { Radio, RadioGroup as PrimitiveRadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { cva } from "class-variance-authority";
import type { ReactNode } from "react";

const groupStyles = cva("grid", {
  variants: {
    layout: { rows: "mt-8 max-w-lead gap-0.5", cards: "gap-3" },
  },
});

export function RadioGroup<Value extends string>({
  label,
  value,
  layout,
  onValueChange,
  children,
}: {
  label: string;
  value: Value;
  layout: "rows" | "cards";
  onValueChange: (value: Value) => void;
  children: ReactNode;
}) {
  return (
    <PrimitiveRadioGroup
      className={groupStyles({ layout })}
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next as Value);
      }}
    >
      {children}
    </PrimitiveRadioGroup>
  );
}

export function RadioRow({ value, children }: { value: string; children: ReactNode }) {
  return (
    <Radio
      value={value}
      className="group grid min-h-12 w-full cursor-pointer grid-cols-[34px_9.5rem_1fr] items-center gap-3 rounded-control py-1.5 pr-3 pl-2 text-left text-on-field-quiet hover:bg-on-field/6 data-checked:bg-on-field/12 data-checked:text-on-field max-sm:grid-cols-[34px_1fr]"
    >
      {children}
    </Radio>
  );
}

export function RadioCard({ value, children }: { value: string; children: ReactNode }) {
  return (
    <label className="grid cursor-pointer grid-cols-[24px_1fr_auto] items-center gap-3.5 rounded-card bg-card p-5 inset-ring-[1.5px] inset-ring-hairline has-data-checked:inset-ring-2 has-data-checked:inset-ring-tick">
      <Radio
        value={value}
        className="grid size-5.5 cursor-pointer place-items-center rounded-full border-2 border-text-quiet data-checked:border-tick"
      >
        <RadioIndicator className="size-2.5 rounded-full bg-tick" />
      </Radio>
      {children}
    </label>
  );
}
