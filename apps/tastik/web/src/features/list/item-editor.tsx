import { addedByName, useEditConflict, useUpdateItem } from "@tastik/client";
import type { Item, ListDetail } from "@tastik/contracts";
import { useState, type ComponentProps } from "react";
import { useLanguage } from "../../language.tsx";
import { ItemForm } from "./item-form.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { XIcon } from "../../ui/icons.ts";
import { IconButton } from "@quintal/ui/web";
import { SidePanel } from "../../ui/motion.tsx";
import type { useDiscardChanges } from "../../ui/discard-changes.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../ui/dialog.tsx";
import { AddedBy } from "../sharing/added-by.tsx";

export type Editing = { itemId: string } | { itemId?: undefined; tagId?: string; name?: string };

export function ItemEditor({
  list,
  me,
  editing,
  docked,
  discard,
  onClose,
}: {
  list: ListDetail;
  me: string | undefined;
  editing: Editing | null;
  docked: boolean;
  discard: ReturnType<typeof useDiscardChanges>;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [another, setAnother] = useState(false);
  const item = list.items.find((entry) => entry.id === editing?.itemId);
  const missing = editing?.itemId !== undefined && item === undefined;

  const close = () => discard.leave(onClose);
  const askToClose = () => discard.ask(close);

  useShortcut(docked && editing !== null ? "escape" : null, askToClose, { allowInInput: true });
  const title = t(editing?.itemId ? "editItem.title" : "editItem.newTitle");
  const addedBy = item ? (
    <AddedBy name={addedByName(list, item, me)} className="text-sm text-muted-foreground" />
  ) : null;
  const body = missing ? (
    <p role="alert" className="text-sm text-destructive">
      {t("error.itemNotFound")}
    </p>
  ) : editing === null ? null : (
    <EditedItem
      key={`${editing.itemId ?? `new-${editing.name ?? ""}`}-${discard.discards}`}
      list={list}
      item={item}
      tagId={editing.itemId === undefined ? editing.tagId : undefined}
      name={editing.itemId === undefined ? editing.name : undefined}
      another={another}
      onAnotherChange={setAnother}
      setUnsaved={discard.setUnsaved}
      onLeave={askToClose}
      onClose={close}
    />
  );

  if (docked) {
    return (
      <SidePanel
        open={editing !== null}
        label={title}
        className="sticky top-0 flex h-svh w-[380px] shrink-0 flex-col border-l bg-background"
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <div className="grid min-w-0 flex-1">
            <h2 className="truncate font-heading text-base font-semibold">{title}</h2>
          </div>
          <IconButton
            label={t("app.close")}
            className="-mr-1.5 text-muted-foreground"
            onClick={askToClose}
          >
            <XIcon />
          </IconButton>
        </header>
        <div className="grid flex-1 content-start gap-4 overflow-y-auto overscroll-contain px-4 py-4">
          {addedBy}
          {body}
        </div>
      </SidePanel>
    );
  }

  return (
    <Dialog
      open={editing !== null}
      closeOnOutsidePress={false}
      onOpenChange={(open) => {
        if (!open) askToClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto" closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {addedBy}
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

function EditedItem({
  item,
  ...props
}: Omit<
  ComponentProps<typeof ItemForm>,
  "update" | "changedElsewhere" | "onChangedElsewhere" | "onSaved"
> & { item: Item | undefined }) {
  const update = useUpdateItem();
  const conflict = useEditConflict();
  const [added, setAdded] = useState(0);
  return (
    <ItemForm
      {...props}
      key={`${added}-${conflict.formKey(item?.version ?? 0)}`}
      update={update}
      item={item}
      changedElsewhere={conflict.changedElsewhere}
      onChangedElsewhere={conflict.reload}
      onSaved={() => setAdded((current) => current + 1)}
    />
  );
}
