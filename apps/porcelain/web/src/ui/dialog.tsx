import { IconButton } from "@quintal/ui/web";
import {
  DialogClose,
  DialogContent as SharedContent,
  DialogDescription as SharedDescription,
  DialogTitle as SharedTitle,
} from "@quintal/ui/shadcn/dialog";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { XIcon } from "./icons.ts";

export { Dialog, DialogFooter, DialogHeader } from "@quintal/ui/shadcn/dialog";

export function DialogTitle(props: ComponentProps<typeof SharedTitle>) {
  return <SharedTitle className="pr-10 text-xl font-semibold" {...props} />;
}

export function DialogDescription(props: ComponentProps<typeof SharedDescription>) {
  return <SharedDescription className="text-sm" {...props} />;
}

export function DialogContent({
  closeLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof SharedContent>, "showCloseButton"> & { closeLabel: string }) {
  return (
    <SharedContent
      showCloseButton={false}
      className={cn("max-h-[90dvh] overflow-y-auto", className)}
      {...props}
    >
      {children}
      <DialogClose render={<IconButton label={closeLabel} className="absolute top-4 right-4" />}>
        <XIcon />
      </DialogClose>
    </SharedContent>
  );
}
