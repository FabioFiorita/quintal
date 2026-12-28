import { IconButton } from "@quintal/ui/web";
import {
  DialogClose,
  DialogDescription as SharedDescription,
  DialogOverlay,
  DialogTitle as SharedTitle,
} from "@quintal/ui/shadcn/dialog";
import { DialogContent as Panel } from "@ui-sdk/react/dialog";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { XIcon } from "./icons.ts";

export { Dialog, DialogFooter, DialogHeader, DialogOverlay } from "@quintal/ui/shadcn/dialog";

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
}: {
  closeLabel: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <>
      <DialogOverlay className="bg-black/35 dark:bg-black/60" />
      <Panel
        className={cn(
          "fixed top-1/2 left-1/2 grid max-h-[90dvh] w-[calc(100%-2rem)] max-w-120 -translate-1/2 gap-5 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-5 text-popover-foreground shadow-2xl outline-none data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 wide:p-6",
          className,
        )}
      >
        {children}
        <DialogClose render={<IconButton label={closeLabel} className="absolute top-4 right-4" />}>
          <XIcon />
        </DialogClose>
      </Panel>
    </>
  );
}
