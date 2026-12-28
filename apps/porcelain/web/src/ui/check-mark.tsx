import { cn } from "cn";
import { CheckIcon } from "./icons.ts";

export function CheckMark({
  label,
  checked,
  onChange,
  className,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}) {
  return (
    <span className={cn("relative grid size-5 shrink-0 place-items-center", className)}>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className="peer size-4.5 cursor-pointer appearance-none rounded-sm border-[1.5px] border-edge bg-raised transition-colors after:absolute after:-inset-2 checked:border-celadon checked:bg-celadon hover:border-celadon"
      />
      <CheckIcon
        aria-hidden="true"
        strokeWidth={3}
        className="pointer-events-none absolute size-3 scale-50 text-paper opacity-0 transition peer-checked:scale-100 peer-checked:opacity-100"
      />
    </span>
  );
}
