import { cn } from "cn";
import type { ComponentProps } from "react";
import { Button } from "@quintal/ui/shadcn/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@quintal/ui/shadcn/tooltip";

export function IconButton({
  label,
  tooltip,
  className,
  size,
  ...props
}: Omit<ComponentProps<typeof Button>, "aria-label" | "title" | "size"> & {
  label: string;
  tooltip?: string;
  size?: "icon" | "icon-xs" | "icon-sm" | "icon-lg";
}) {
  return (
    <Tooltip delay={500}>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size={size ?? "icon-sm"}
            aria-label={label}
            className={cn("rounded-md", className)}
            {...props}
          />
        }
      />
      <TooltipContent className="pointer-events-none">{tooltip ?? label}</TooltipContent>
    </Tooltip>
  );
}
