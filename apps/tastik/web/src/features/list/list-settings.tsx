import { useUpdateList } from "@tastik/client";
import {
  listColors,
  listIcons,
  listKinds,
  type ListDetail,
  type UpdateList,
} from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { ChoiceGrid } from "../../ui/choice-grid.tsx";
import { ListGlyph, ToneDot } from "../../ui/list-badge.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { FieldLegend, FieldSet } from "@quintal/ui/shadcn/field";
import { SwitchField } from "../../ui/switch-field.tsx";

export function ListSettings({
  list,
  open,
  onOpenChange,
}: {
  list: ListDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const update = useUpdateList();
  const change = (changes: UpdateList) => update.mutate({ listId: list.id, changes });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("editList.title")}</DialogTitle>
          <DialogDescription>{list.name}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-6">
          <FieldSet>
            <FieldLegend variant="label">{t("editList.icon")}</FieldLegend>
            <ChoiceGrid
              label={t("editList.icon")}
              value={list.icon}
              options={listIcons.map((icon) => ({
                value: icon,
                label: t(`listIcon.${icon}`),
                content: <ListGlyph glyph={icon} />,
              }))}
              onValueChange={(icon) => change({ icon })}
            />
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">{t("editList.color")}</FieldLegend>
            <ChoiceGrid
              label={t("editList.color")}
              value={list.color}
              options={listColors.map((color) => ({
                value: color,
                label: t(`listColor.${color}`),
                content: <ToneDot tone={color} />,
              }))}
              onValueChange={(color) => change({ color })}
            />
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">{t("try.kinds")}</FieldLegend>
            <RadioChoice
              label={t("try.kinds")}
              value={list.kind}
              options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
              onValueChange={(kind) => change({ kind })}
            />
            <p className="text-sm text-muted-foreground">{t("editList.kindChange")}</p>
          </FieldSet>
          <div className="grid gap-4">
            {list.kind === "kanban" ? null : (
              <SwitchField
                label={t("editList.hideCheckboxes")}
                checked={list.hideCheckboxes}
                onCheckedChange={(hideCheckboxes) => change({ hideCheckboxes })}
              />
            )}
            {list.kind === "calculator" || list.kind === "multi" ? (
              <SwitchField
                label={t("editList.showTotal")}
                checked={list.showTotal}
                onCheckedChange={(showTotal) => change({ showTotal })}
              />
            ) : null}
          </div>
          {update.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {t(saveFailure(update.error))}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <DialogClose render={<Button />}>{t("app.close")}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
