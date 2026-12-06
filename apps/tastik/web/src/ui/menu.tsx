import { cn } from "cn";
import type { ComponentProps } from "react";
import {
  ContextMenuContent as ShadcnContextContent,
  ContextMenuItem as ShadcnContextItem,
  ContextMenuTrigger as ShadcnContextTrigger,
} from "@quintal/ui/shadcn/context-menu";
import {
  DropdownMenuCheckboxItem as ShadcnCheckboxItem,
  DropdownMenuContent as ShadcnContent,
  DropdownMenuItem as ShadcnItem,
  DropdownMenuRadioItem as ShadcnRadioItem,
} from "@quintal/ui/shadcn/dropdown-menu";

export {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@quintal/ui/shadcn/dropdown-menu";

export { ContextMenu, ContextMenuSeparator } from "@quintal/ui/shadcn/context-menu";

export function DropdownMenuContent({ className, ...props }: ComponentProps<typeof ShadcnContent>) {
  return (
    <ShadcnContent
      className={cn("rounded-md shadow-lg overscroll-contain", className)}
      {...props}
    />
  );
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof ShadcnItem>) {
  return <ShadcnItem className={cn("rounded-sm", className)} {...props} />;
}

export function DropdownMenuCheckboxItem({
  className,
  ...props
}: ComponentProps<typeof ShadcnCheckboxItem>) {
  return <ShadcnCheckboxItem className={cn("rounded-sm", className)} {...props} />;
}

export function DropdownMenuRadioItem({
  className,
  ...props
}: ComponentProps<typeof ShadcnRadioItem>) {
  return <ShadcnRadioItem className={cn("rounded-sm", className)} {...props} />;
}

const keepsBrowserMenu = "input, textarea, select, a[href], [contenteditable='true']";

export function ContextMenuTrigger({
  className,
  ...props
}: ComponentProps<typeof ShadcnContextTrigger>) {
  return (
    <ShadcnContextTrigger
      className={cn("select-auto", className)}
      onContextMenuCapture={(event) => {
        if (event.target instanceof Element && event.target.closest(keepsBrowserMenu)) {
          event.stopPropagation();
        }
      }}
      {...props}
    />
  );
}

export function ContextMenuContent({
  className,
  ...props
}: ComponentProps<typeof ShadcnContextContent>) {
  return (
    <ShadcnContextContent
      className={cn("rounded-md shadow-lg overscroll-contain", className)}
      {...props}
    />
  );
}

export function ContextMenuItem({ className, ...props }: ComponentProps<typeof ShadcnContextItem>) {
  return <ShadcnContextItem className={cn("rounded-sm", className)} {...props} />;
}
