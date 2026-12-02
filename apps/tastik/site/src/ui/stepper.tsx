import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";

const styles = {
  button:
    "grid h-11 min-w-11 cursor-pointer place-items-center rounded-control bg-inset font-sans text-[20px] leading-none font-medium text-text ring-1 ring-hairline hover:bg-control-hover",
  count:
    "w-[3.5ch] bg-transparent p-0 text-center text-[17px] leading-none font-semibold text-inherit tabular-nums",
};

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
  locale: string;
  label: string;
  fewer: string;
  more: string;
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
        <NumberInputDecrement aria-label={fewer} className={styles.button}>
          −
        </NumberInputDecrement>
        <NumberInputControl aria-label={label} className={styles.count} />
        <NumberInputIncrement aria-label={more} className={styles.button}>
          +
        </NumberInputIncrement>
      </NumberInputGroup>
    </NumberInput>
  );
}
