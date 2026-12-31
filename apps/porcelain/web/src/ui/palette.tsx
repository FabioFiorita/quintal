import { Command, CommandInput } from "@quintal/ui/shadcn/command";
import { DialogContent } from "@ui-sdk/react/dialog";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from "@quintal/ui/shadcn/dialog";

export { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@quintal/ui/shadcn/command";

export function Palette({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogOverlay className="bg-black/20 dark:bg-black/50" />
      <DialogContent className="fixed top-[14dvh] left-1/2 w-[calc(100%-2rem)] max-w-140 -translate-x-1/2 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-2xl outline-none data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Command className="rounded-none p-0 [&_[data-slot=input-group]]:h-11 [&_[data-slot=input-group]]:border-transparent! [&_[data-slot=input-group]]:bg-transparent [&_[data-slot=input-group]]:ring-0! [&>[data-slot=command-input-wrapper]]:border-b">
          <CommandInput placeholder={title} />
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
}
