import { Button as PrimitiveButton } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";

const buttonStyles = cva(
  "cursor-pointer font-sans transition-[background-color,scale,opacity] duration-150 active:scale-95 disabled:cursor-default disabled:opacity-60",
  {
    variants: {
      tone: {
        solid:
          "min-h-12 rounded-control bg-action px-4.5 text-[16px] leading-none font-semibold text-on-action",
        pill: "relative grid h-8 min-w-8 place-items-center rounded-full bg-inset px-3 text-[14px] leading-none font-medium whitespace-nowrap text-text ring-1 ring-hairline after:absolute after:-inset-1.5 after:content-[''] hover:bg-control-hover",
        quiet:
          "inline-flex min-h-11 shrink-0 items-center rounded-[10px] px-3 whitespace-nowrap text-[15px] font-medium text-text-quiet hover:bg-control-hover hover:text-text",
        icon: "relative grid size-8 flex-none place-items-center rounded-lg text-[20px] leading-none text-text-quiet after:absolute after:-inset-1.5 after:content-[''] hover:bg-control-hover hover:text-text",
      },
    },
  },
);

export function Button({
  tone,
  children,
  ...props
}: Pick<
  ComponentProps<typeof PrimitiveButton>,
  "type" | "onClick" | "aria-label" | "disabled" | "form"
> &
  Required<VariantProps<typeof buttonStyles>> & { children: ReactNode }) {
  return (
    <PrimitiveButton {...props} className={buttonStyles({ tone })}>
      {children}
    </PrimitiveButton>
  );
}
