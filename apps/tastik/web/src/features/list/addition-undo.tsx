import {
  createToaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastRegion,
  ToastTitle,
} from "@quintal/ui/shadcn/toast";
import { useBulkItems } from "@tastik/client";
import { additionSnapshot, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useOrganize } from "../organize/organize.tsx";
import { useLanguage } from "../../language.tsx";

export function useAdditionUndo(listId: string) {
  const { t, locale } = useLanguage();
  const remove = useBulkItems();
  const organized = useOrganize();
  const [toaster] = useState(() => createToaster({ duration: 8000 }));
  function added(items: readonly Item[]) {
    organized.dismiss();
    const expected = items.map(additionSnapshot);
    toaster({
      id: "addition",
      title:
        items.length === 1
          ? t("list.itemAdded")
          : t("list.itemsAdded", { number: numbers(locale)(items.length) }),
      action: {
        label: t("list.undoAdd"),
        onAction: () => remove.mutate({ listId, change: { action: "undoAdd", expected } }),
      },
    });
  }
  const toast = (
    <ToastRegion
      className="[:root:has([aria-modal=true])_&]:hidden"
      toaster={toaster}
      aria-label={t("list.additions")}
    >
      {() => (
        <Toast>
          <ToastContent>
            <ToastTitle className="min-w-0 flex-1" />
            <ToastAction onMouseDown={(event) => event.preventDefault()} />
            <ToastClose aria-label={t("app.close")} />
          </ToastContent>
        </Toast>
      )}
    </ToastRegion>
  );
  return { added, toast, dismiss: () => toaster.dismiss("addition") };
}
