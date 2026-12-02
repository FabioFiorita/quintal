import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";

const styles = {
  button:
    "relative grid size-8 cursor-pointer place-items-center rounded-lg bg-inset font-sans text-[17px] leading-none font-medium text-text ring-1 ring-hairline after:absolute after:-inset-1.5 after:content-[''] transition-[background-color,scale] duration-150 hover:bg-control-hover active:scale-90",
  count:
    "w-[3.5ch] bg-transparent p-0 text-center text-[16px] leading-none font-semibold text-inherit tabular-nums",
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
      <NumberInputGroup className="flex items-center gap-1.5">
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
