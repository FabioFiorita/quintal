import { cn } from "cn";
import type { ComponentProps } from "react";
import { XIcon } from "./icons.ts";
import { Button } from "@quintal/ui/shadcn/button";
import {
  DialogClose,
  DialogContent as ShadcnDialogContent,
  DialogFooter as ShadcnDialogFooter,
} from "@quintal/ui/shadcn/dialog";

export {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@quintal/ui/shadcn/dialog";

export function DialogContent({
  closeLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ShadcnDialogContent>, "showCloseButton"> & {
  closeLabel: string;
}) {
  return (
    <ShadcnDialogContent
      showCloseButton={false}
      className={cn("rounded-lg overscroll-contain", className)}
      {...props}
    >
      {children}
      <DialogClose
        render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}
      >
        <XIcon />
        <span className="sr-only">{closeLabel}</span>
      </DialogClose>
    </ShadcnDialogContent>
  );
}

export function DialogFooter(
  props: Omit<ComponentProps<typeof ShadcnDialogFooter>, "showCloseButton">,
) {
  return <ShadcnDialogFooter {...props} />;
}
