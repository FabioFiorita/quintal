import {
  SegmentedControl as PrimitiveSegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";

export function SegmentedControl<Value extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onValueChange: (value: Value) => void;
}) {
  return (
    <PrimitiveSegmentedControl
      className="flex flex-wrap gap-1.5"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next as Value);
      }}
    >
      {options.map((option) => (
        <SegmentedControlItem
          key={option.value}
          value={option.value}
          className="min-h-10 cursor-pointer rounded-full bg-control px-4 text-[15px] leading-none font-medium whitespace-nowrap text-text ring-1 ring-hairline transition-[background-color,color,box-shadow,scale] duration-200 hover:bg-control-hover active:scale-95 data-checked:bg-action data-checked:text-on-action data-checked:ring-action"
        >
          {option.label}
        </SegmentedControlItem>
      ))}
    </PrimitiveSegmentedControl>
  );
}
