import { useSetV4ActiveLists, v4ItemCount, v4ListChoices } from "@tastik/client";
import { v4FreeLimits, type Lists, type V4ActiveLists } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Button } from "@quintal/ui/web";

export function FreeLists({ lists, active }: { lists: Lists; active: V4ActiveLists }) {
  const { t } = useLanguage();
  const save = useSetV4ActiveLists();
  const [draft, setDraft] = useState<string[]>();
  const selected = draft ?? active.listIds;
  const close = () => setDraft(undefined);
  const choices = v4ListChoices(lists);
  const items = v4ItemCount(choices, selected);

  return (
    <>
      <span className="flex-1 basis-52">{t("v4Free.summary")}</span>
      {choices.length === 0 ? (
        <span className="text-sm text-muted-foreground">{t("v4Free.empty")}</span>
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            save.reset();
            setDraft(active.listIds);
          }}
        >
          {t("v4Free.choose")}
        </Button>
      )}
      <Dialog open={draft !== undefined} onOpenChange={close}>
        <DialogContent
          closeLabel={t("app.close")}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle>{t("v4Free.choose")}</DialogTitle>
            <DialogDescription>{t("v4Free.limits")}</DialogDescription>
          </DialogHeader>
          <div className="grid divide-y">
            {choices.map((list) => {
              const checked = selected.includes(list.id);
              const progress = t("try.progress", { done: list.doneCount, total: list.itemCount });
              const kind = t(`try.kind.${list.kind}`);
              return (
                <label key={list.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <Checkbox
                    aria-label={`${list.name}, ${kind}, ${progress}`}
                    checked={checked}
                    disabled={save.isPending || (!checked && selected.length >= v4FreeLimits.lists)}
                    onCheckedChange={(next) =>
                      setDraft(
                        next ? [...selected, list.id] : selected.filter((id) => id !== list.id),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1 py-2 break-words">
                    {list.name}
                    <span className="block text-xs text-muted-foreground">{kind}</span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{progress}</span>
                </label>
              );
            })}
          </div>
          <p role="status" className="text-sm text-muted-foreground">
            {t("v4Free.usage", { lists: selected.length, items })}
          </p>
          {items > v4FreeLimits.items ? <p className="text-sm">{t("v4Free.reduce")}</p> : null}
          {save.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {t("v4Free.failed")}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              loading={save.isPending}
              onClick={() => save.mutate({ listIds: selected }, { onSuccess: close })}
            >
              {t("list.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
