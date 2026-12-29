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
      "m-px size-4.5 cursor-pointer border-[1.5px] border-edge bg-raised hover:border-foreground data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:bg-raised dark:data-checked:bg-primary",
      className,
    )}
  />
);
