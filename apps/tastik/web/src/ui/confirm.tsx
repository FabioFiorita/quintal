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
} from "./shadcn/alert-dialog.tsx";
import { Button } from "./shadcn/button.tsx";

export function Confirm({
  trigger,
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
        <AlertDialogTrigger render={<Button variant="ghost" />}>{trigger}</AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {aside}
        <AlertDialogFooter>
          <AlertDialogCancel>{cancel}</AlertDialogCancel>
          <AlertDialogCancel
            variant={destructive === false ? "default" : "destructive"}
            action={onConfirm}
          >
            {confirm}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
