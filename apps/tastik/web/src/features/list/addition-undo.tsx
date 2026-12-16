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
import type { Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";

export function useAdditionUndo(listId: string) {
  const { t, locale } = useLanguage();
  const remove = useBulkItems();
  const [toaster] = useState(() => createToaster({ duration: 8000 }));
  function added(items: readonly Item[]) {
    const expected = items.map((item) => ({
      id: item.id,
      version: item.version,
      updatedAt: item.updatedAt,
      state: item.kind === "kanban" ? item.stage : item.done,
    }));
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
    <ToastRegion toaster={toaster} aria-label={t("list.additions")}>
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
  return { added, toast };
}
