import { Button as PrimitiveButton } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

const buttonStyles = cva(
  "relative flex min-h-11 justify-center rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed",
  {
    variants: {
      tone: {
        primary: "bg-primary text-on-primary hover:bg-primary-hover",
        secondary: "border border-input-border bg-surface text-text hover:bg-surface-muted",
      },
    },
    defaultVariants: { tone: "primary" },
  },
);

export function Button({
  busy,
  busyLabel,
  children,
  className,
  tone,
  disabled,
  ...props
}: Pick<ComponentProps<typeof PrimitiveButton>, "type" | "onClick" | "disabled"> &
  VariantProps<typeof buttonStyles> & {
    busy?: boolean;
    busyLabel?: string;
    className?: string;
    children: ReactNode;
  }) {
  return (
    <PrimitiveButton
      {...props}
      className={cn(buttonStyles({ tone }), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
    >
      <span className={cn(busy && "invisible")} aria-hidden={busy || undefined}>
        {children}
      </span>
      {busy && (
        <span className="absolute inset-0 grid place-items-center">{busyLabel ?? children}</span>
      )}
    </PrimitiveButton>
  );
}
