import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@quintal/ui/shadcn/dialog";
import { useFreeListChoice, v4ListChoices } from "@tastik/client";
import type { Lists, V4ActiveLists } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Button, DialogContent, FormProblem } from "@quintal/ui/web";

export function FreeLists({ lists, active }: { lists: Lists; active: V4ActiveLists }) {
  const { t } = useLanguage();
  const choice = useFreeListChoice(v4ListChoices(lists), active.listIds);

  return (
    <>
      <span className="flex-1 basis-52">{t("v4Free.summary")}</span>
      {choice.choices.length === 0 ? (
        <span className="text-sm text-muted-foreground">{t("v4Free.empty")}</span>
      ) : (
        <Button size="sm" variant="outline" onClick={choice.start}>
          {t("v4Free.choose")}
        </Button>
      )}
      <Dialog open={choice.open} onOpenChange={choice.close}>
        <DialogContent
          closeLabel={t("app.close")}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle>{t("v4Free.choose")}</DialogTitle>
            <DialogDescription>{t("v4Free.limits")}</DialogDescription>
          </DialogHeader>
          <div className="grid divide-y">
            {choice.choices.map(({ list, chosen, disabled, choose }) => {
              const progress = t("try.progress", { done: list.doneCount, total: list.itemCount });
              const kind = t(`try.kind.${list.kind}`);
              return (
                <label key={list.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <Checkbox
                    aria-label={`${list.name}, ${kind}, ${progress}`}
                    checked={chosen}
                    disabled={disabled}
                    onCheckedChange={(on) => choose(on === true)}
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
            {t("v4Free.usage", choice.usage)}
          </p>
          {choice.tooManyItems ? <p className="text-sm">{t("v4Free.reduce")}</p> : null}
          {choice.failed ? <FormProblem message={t("v4Free.failed")} /> : null}
          <DialogFooter>
            <Button loading={choice.saving} onClick={choice.save}>
              {t("list.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
