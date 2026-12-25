import {
  createToaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastRegion,
  ToastTitle,
} from "@quintal/ui/shadcn/toast";
import { useBulkItems, useCreateItem, useDeleteItem, useLastOrganized } from "@tastik/client";
import { additionSnapshot, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { createContext, use, useState, type ReactNode } from "react";
import { useOrganize } from "../organize/organize.tsx";
import { useLanguage } from "../../language.tsx";

interface Undo {
  readonly offer: (title: string, onUndo: () => void) => void;
  readonly dismiss: () => void;
}

const UndoContext = createContext<Undo>({ offer: () => undefined, dismiss: () => undefined });

export function UndoProvider({ listId, children }: { listId: string; children: ReactNode }) {
  const { t } = useLanguage();
  const organized = useOrganize();
  const organizedAt = useLastOrganized(listId).last?.at;
  const [toaster] = useState(() => createToaster({ duration: 8000 }));
  const [offeredAt, setOfferedAt] = useState(0);
  const organizedSince = organizedAt !== undefined && organizedAt > offeredAt;

  function offer(title: string, onUndo: () => void) {
    organized.dismiss();
    setOfferedAt(Date.now());
    toaster({ id: "undo", title, action: { label: t("list.undo"), onAction: onUndo } });
  }

  return (
    <UndoContext value={{ offer, dismiss: () => toaster.dismiss("undo") }}>
      {children}
      {organizedSince ? null : (
        <ToastRegion
          className="[:root:has([aria-modal=true])_&]:hidden"
          toaster={toaster}
          aria-label={t("list.latestChange")}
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
      )}
    </UndoContext>
  );
}

export function useAdditionUndo(listId: string) {
  const { t, locale } = useLanguage();
  const { offer, dismiss } = use(UndoContext);
  const remove = useBulkItems();
  function added(items: readonly Item[]) {
    const expected = items.map(additionSnapshot);
    offer(
      items.length === 1
        ? t("list.itemAdded")
        : t("list.itemsAdded", { number: numbers(locale)(items.length) }),
      () => remove.mutate({ listId, change: { action: "undoAdd", expected } }),
    );
  }
  return { added, dismiss };
}

export function useDeleteWithUndo(listId: string) {
  const { t } = useLanguage();
  const { offer } = use(UndoContext);
  const restoration = useCreateItem();
  const removal = useDeleteItem((item) =>
    offer(t("list.itemDeleted"), () => restoration.mutate({ listId, item })),
  );
  return (itemId: string) => removal.mutate({ listId, itemId });
}
