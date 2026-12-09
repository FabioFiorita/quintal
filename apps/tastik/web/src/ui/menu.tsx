import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircleIcon } from "./icons.ts";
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

export function DropdownMenuItem({
  className,
  loading,
  disabled,
  closeOnSelect,
  children,
  ...props
}: Omit<ComponentProps<typeof ShadcnItem>, "children"> & {
  children?: ReactNode;
  loading?: boolean;
}) {
  const busy = loading === true;
  return (
    <ShadcnItem
      {...props}
      {...(busy ? { "aria-busy": true, "data-loading": "" } : {})}
      disabled={disabled === true || busy}
      closeOnSelect={loading === undefined ? closeOnSelect : false}
      className={cn(
        "rounded-sm data-loading:data-disabled:opacity-100 data-loading:[&>svg:not([data-slot=menu-item-spinner])]:hidden",
        className,
      )}
    >
      {busy ? (
        <LoaderCircleIcon
          aria-hidden="true"
          data-slot="menu-item-spinner"
          className="animate-spin"
        />
      ) : null}
      {children}
    </ShadcnItem>
  );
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
