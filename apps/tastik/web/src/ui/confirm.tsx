import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@quintal/ui/shadcn/alert-dialog";
import { Button } from "@quintal/ui/web";

export function Confirm({
  trigger,
  triggerVariant,
  triggerLabel,
  open,
  onOpenChange,
  title,
  description,
  aside,
  confirm,
  cancel,
  destructive,
  onConfirm,
}: {
  trigger?: string;
  triggerVariant?: "ghost" | "outline" | "destructive";
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  aside?: ReactNode;
  confirm: string;
  cancel: string;
  destructive?: boolean;
  onConfirm: () => Promise<unknown>;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger === undefined ? null : (
        <AlertDialogTrigger
          render={<Button variant={triggerVariant ?? "ghost"} aria-label={triggerLabel} />}
        >
          {trigger}
        </AlertDialogTrigger>
      )}
      <AlertDialogContent className="rounded-xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {aside}
        <AlertDialogFooter>
          <AlertDialogCancel render={<Button variant="outline" />}>{cancel}</AlertDialogCancel>
          <AlertDialogCancel
            render={<Button variant={destructive === false ? "default" : "destructive"} />}
            action={onConfirm}
          >
            {confirm}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
