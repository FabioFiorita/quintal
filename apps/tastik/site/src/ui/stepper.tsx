import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import { cva } from "class-variance-authority";

const styles = {
  button: cva("grid cursor-pointer place-items-center font-sans leading-none", {
    variants: {
      size: {
        list: "h-11 min-w-11 rounded-control bg-card text-[20px] font-medium text-text hover:bg-control-hover",
        widget:
          "size-7.5 rounded-lg bg-phone-button text-[16px] font-semibold text-phone-ink focus-visible:outline-phone-focus",
      },
    },
  }),
  count: cva(
    "bg-transparent p-0 text-center leading-none font-semibold text-inherit tabular-nums",
    {
      variants: { size: { list: "w-[3.5ch] text-[16px]", widget: "w-[3ch] text-[14px]" } },
    },
  ),
};

export function Stepper({
  value,
  step,
  locale,
  label,
  fewer,
  more,
  size,
  onValueChange,
}: {
  value: number;
  step: number;
  locale: string;
  label: string;
  fewer: string;
  more: string;
  size: "list" | "widget";
  onValueChange: (value: number) => void;
}) {
  return (
    <NumberInput
      value={value}
      min={0}
      step={step}
      locale={locale}
      onValueChange={(next) => onValueChange(next ?? 0)}
    >
      <NumberInputGroup className="flex items-center gap-1">
        <NumberInputDecrement aria-label={fewer} className={styles.button({ size })}>
          −
        </NumberInputDecrement>
        <NumberInputControl aria-label={label} className={styles.count({ size })} />
        <NumberInputIncrement aria-label={more} className={styles.button({ size })}>
          +
        </NumberInputIncrement>
      </NumberInputGroup>
    </NumberInput>
  );
}
