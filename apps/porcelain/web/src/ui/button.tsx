import { Button as SharedButton, IconButton as SharedIconButton } from "@quintal/ui/web";
import { cn } from "cn";
import type { ComponentProps } from "react";

export function Button({
  compact,
  wraps,
  variant: asked,
  className,
  ...props
}: Omit<ComponentProps<typeof SharedButton>, "size"> & { compact?: boolean; wraps?: boolean }) {
  const variant = asked ?? "outline";
  return (
    <SharedButton
      type="button"
      size="sm"
      variant={variant}
      className={cn(
        compact && "h-7 px-2.5",
        wraps && "h-auto min-h-8 max-w-full shrink py-1.5 text-left whitespace-normal",
        variant === "default" &&
          "not-data-loading:not-data-pending:data-disabled:bg-pick not-data-loading:not-data-pending:data-disabled:text-muted-foreground not-data-loading:not-data-pending:data-disabled:opacity-100",
        variant === "outline" && "border-edge bg-raised hover:bg-sunk dark:hover:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({ className, ...props }: ComponentProps<typeof SharedIconButton>) {
  return (
    <SharedIconButton
      size="icon-sm"
      className={cn("text-muted-foreground hover:bg-hover hover:text-foreground", className)}
      {...props}
    />
  );
}
