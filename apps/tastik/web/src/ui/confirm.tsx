import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";

export function Confirm({
  trigger,
  title,
  description,
  confirm,
  cancel,
  onConfirm,
}: {
  trigger: string;
  title: string;
  description: string;
  confirm: string;
  cancel: string;
  onConfirm: () => Promise<unknown>;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger className="inline-flex min-h-11 cursor-pointer items-center rounded-[10px] px-3 text-[15px] font-medium text-text-quiet hover:bg-control-hover hover:text-text">
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="fixed inset-0 z-10 bg-ground/80" />
      <AlertDialogContent className="fixed top-1/2 left-1/2 z-20 grid w-[min(26rem,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 animate-arrive gap-3 rounded-card bg-card p-5 shadow-lifted ring-1 ring-hairline">
        <AlertDialogTitle className="text-[20px] font-bold tracking-[-0.01em]">
          {title}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-text-quiet">{description}</AlertDialogDescription>
        <div className="flex justify-end gap-2 pt-2">
          <AlertDialogClose className="min-h-12 cursor-pointer rounded-control px-4.5 font-medium hover:bg-control-hover">
            {cancel}
          </AlertDialogClose>
          <AlertDialogClose
            action={onConfirm}
            className="min-h-12 cursor-pointer rounded-control bg-action px-4.5 font-semibold text-on-action"
          >
            {confirm}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
