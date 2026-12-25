import { SwatchPicker, type MarkColor } from "@quintal/ui/mobile";
import { ListMark, type ListMarkIcon } from "./list-mark.tsx";

export function IconPicker<Icon extends ListMarkIcon>({
  label,
  options,
  value,
  color,
  optionLabel,
  onChange,
}: {
  label: string;
  options: readonly Icon[];
  value: Icon;
  color: MarkColor;
  optionLabel: (icon: Icon) => string;
  onChange: (icon: Icon) => void;
}) {
  return (
    <SwatchPicker
      label={label}
      options={options}
      value={value}
      optionLabel={optionLabel}
      onChange={onChange}
    >
      {(icon) => <ListMark icon={icon} color={color} size="small" />}
    </SwatchPicker>
  );
}
