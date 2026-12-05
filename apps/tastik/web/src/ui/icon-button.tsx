import type { ComponentProps } from "react";
import { Button } from "@quintal/ui/shadcn/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@quintal/ui/shadcn/tooltip";

export function IconButton({
  label,
  ...props
}: Omit<ComponentProps<typeof Button>, "aria-label" | "title"> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button type="button" variant="ghost" size="icon-sm" aria-label={label} {...props} />
        }
      />
      <TooltipContent className="pointer-events-none">{label}</TooltipContent>
    </Tooltip>
  );
}
