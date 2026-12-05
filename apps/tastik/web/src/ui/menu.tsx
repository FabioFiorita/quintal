import { cn } from "cn";
import type { ComponentProps } from "react";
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
