import {
  SegmentedControl as PrimitiveSegmentedControl,
  SegmentedControlIndicator,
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
    <div className="max-lg:overflow-x-auto max-lg:[scrollbar-width:none] max-lg:[&::-webkit-scrollbar]:hidden">
      <PrimitiveSegmentedControl
        className="relative isolate flex gap-0.5 rounded-control bg-control p-1 max-lg:w-max max-lg:min-w-full"
        aria-label={label}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next as Value);
        }}
      >
        <SegmentedControlIndicator className="absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) -z-1 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-lg bg-card shadow-[0_1px_3px_rgb(4_30_18/0.12)] transition-[left,width] duration-250 ease-settle not-data-visible:invisible data-[activation-direction=none]:transition-none" />
        {options.map((option) => (
          <SegmentedControlItem
            key={option.value}
            value={option.value}
            className="min-h-10 flex-1 basis-0 cursor-pointer rounded-lg px-1.5 text-[15px] leading-none font-medium whitespace-nowrap text-text-quiet hover:text-text data-checked:text-text max-lg:flex-none max-lg:basis-auto max-lg:px-3.5"
          >
            {option.label}
          </SegmentedControlItem>
        ))}
      </PrimitiveSegmentedControl>
    </div>
  );
}
