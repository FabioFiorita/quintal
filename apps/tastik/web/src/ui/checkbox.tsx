import { Checkbox as PrimitiveCheckbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";

export function Checkbox({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <PrimitiveCheckbox
      className="relative grid size-6.5 flex-none cursor-pointer place-items-center rounded-lg border-2 border-text-quiet after:absolute after:-inset-2.5 after:content-[''] transition-colors duration-150 active:scale-90 data-checked:border-tick data-checked:bg-tick"
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
      aria-label={label}
    >
      <CheckboxIndicator
        aria-hidden="true"
        className="-mt-0.75 h-3.5 w-2 animate-pop rotate-45 border-r-[2.5px] border-b-[2.5px] border-on-tick"
      />
    </PrimitiveCheckbox>
  );
}
