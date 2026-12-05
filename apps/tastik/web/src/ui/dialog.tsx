import { cn } from "cn";
import type { ComponentProps } from "react";
import { XIcon } from "./icons.ts";
import { IconButton } from "@quintal/ui/web";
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
      className={cn("rounded-xl overscroll-contain", className)}
      {...props}
    >
      {children}
      <DialogClose render={<IconButton label={closeLabel} className="absolute top-4 right-4" />}>
        <XIcon />
      </DialogClose>
    </ShadcnDialogContent>
  );
}

export function DialogFooter(
  props: Omit<ComponentProps<typeof ShadcnDialogFooter>, "showCloseButton">,
) {
  return <ShadcnDialogFooter {...props} />;
}
