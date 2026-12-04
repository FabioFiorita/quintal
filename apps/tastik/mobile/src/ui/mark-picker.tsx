import { SwatchPicker } from "@quintal/ui/mobile";
import { ColorDot, ListMark, type ListMarkColor, type ListMarkIcon } from "./list-mark.tsx";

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
  color: ListMarkColor;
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

export function ColorPicker<Color extends ListMarkColor>({
  label,
  options,
  value,
  optionLabel,
  onChange,
}: {
  label: string;
  options: readonly Color[];
  value: Color;
  optionLabel: (color: Color) => string;
  onChange: (color: Color) => void;
}) {
  return (
    <SwatchPicker
      label={label}
      options={options}
      value={value}
      optionLabel={optionLabel}
      onChange={onChange}
    >
      {(color) => <ColorDot color={color} />}
    </SwatchPicker>
  );
}
