import {
  DropdownMenuContent as ShadcnContent,
  DropdownMenuItem as ShadcnItem,
} from "@quintal/ui/shadcn/dropdown-menu";
import { cn } from "cn";
import { LoaderCircleIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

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
