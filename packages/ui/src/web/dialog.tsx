import { DialogClose, DialogContent as ShadcnDialogContent } from "@quintal/ui/shadcn/dialog";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { IconButton } from "./icon-button.tsx";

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
