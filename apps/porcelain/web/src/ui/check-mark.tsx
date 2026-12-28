import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { cn } from "cn";

export const CheckMark = ({
  label,
  checked,
  onChange,
  className,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}) => (
  <Checkbox
    aria-label={label}
    checked={checked}
    onCheckedChange={(next) => onChange(next === true)}
    className={cn(
      "m-px size-4.5 cursor-pointer border-[1.5px] border-edge bg-raised hover:border-celadon data-checked:border-celadon data-checked:bg-celadon data-checked:text-paper dark:bg-raised dark:data-checked:bg-celadon",
      className,
    )}
  />
);
