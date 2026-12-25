import {
  NumberInput,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import { MinusIcon, PlusIcon } from "lucide-react";
import { numbers, type Locale } from "@tastik/i18n";
import { RollingNumber } from "./rolling-number.tsx";
import { buttonVariants } from "@quintal/ui/shadcn/button";

export function Stepper({
  value,
  step,
  locale,
  label,
  fewer,
  more,
  onValueChange,
}: {
  value: number;
  step: number;
  locale: Locale;
  label: string;
  fewer: string;
  more: string;
  onValueChange: (value: number) => void;
}) {
  const button = buttonVariants({ variant: "outline", size: "icon-sm" });
  const stepsToZero = Math.ceil(value / step);
  return (
    <NumberInput
      value={stepsToZero}
      min={0}
      locale={locale}
      onValueChange={(next) => onValueChange(next ? value + (next - stepsToZero) * step : 0)}
    >
      <NumberInputGroup className="flex items-center gap-1.5">
        <NumberInputDecrement aria-label={fewer} className={button}>
          <MinusIcon />
        </NumberInputDecrement>
        <span
          aria-live="polite"
          aria-label={label}
          className="w-10 text-center font-semibold tabular-nums"
        >
          <RollingNumber value={value} text={numbers(locale)(value)} />
        </span>
        <NumberInputIncrement aria-label={more} className={button}>
          <PlusIcon />
        </NumberInputIncrement>
      </NumberInputGroup>
    </NumberInput>
  );
}
