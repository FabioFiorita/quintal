import { useCreateList, useDescribeList, useNewId, useUpdateList } from "@tastik/client";
import {
  createListSchema,
  describeListSchema,
  invalidNameCode,
  listColors,
  listIcons,
  listKinds,
  newListDefaults,
  updateListSchema,
  type ListColor,
  type ListDetail,
  type ListIcon,
  type ListKind,
  type UpdateList,
} from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { BusyLabel } from "../../ui/busy-label.tsx";
import { ChoiceGrid } from "../../ui/choice-grid.tsx";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { ListGlyph, ToneDot } from "../../ui/list-badge.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { SwitchField } from "../../ui/switch-field.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";
import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";
import { aiFailure, saveFailure } from "../saving.ts";

const ways = ["name", "describe"] as const;
type Way = (typeof ways)[number];

export function ListDialog({
  list,
  open,
  onOpenChange,
}: {
  list?: ListDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const field = useRef<HTMLInputElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        closeLabel={t("app.close")}
        initialFocus={() => field.current}
      >
        <ListForm list={list} field={field} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ListForm({
  list,
  field,
  onDone,
}: {
  list: ListDetail | undefined;
  field: RefObject<HTMLInputElement | null>;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  const creation = useCreateList();
  const description = useDescribeList();
  const update = useUpdateList();
  const newId = useNewId();
  const titleId = useId();
  const nameId = useId();
  const [way, setWay] = useState<Way>("name");
  const [described, setDescribed] = useState("");
  const [name, setName] = useState(list?.name ?? "");
  const [kind, setKind] = useState<ListKind>(list?.kind ?? "simple");
  const [icon, setIcon] = useState<ListIcon>(list?.icon ?? newListDefaults.icon);
  const [color, setColor] = useState<ListColor>(list?.color ?? newListDefaults.color);
  const [hideCheckboxes, setHideCheckboxes] = useState(list?.hideCheckboxes ?? false);
  const [showTotal, setShowTotal] = useState(list?.showTotal ?? true);
  const [invalid, setInvalid] = useState(false);
  const pending = creation.isPending || description.isPending;
  const describing = list === undefined && way === "describe";

  function show(created: { id: string; kind: ListKind }) {
    onDone();
    analytics.listCreated(created.kind);
    void navigate({ to: "/lists/$listId", params: { listId: created.id } });
  }

  function save(editing: ListDetail) {
    const draft: UpdateList = { name, kind, icon, color, hideCheckboxes, showTotal };
    const parsed = updateListSchema.safeParse(draft);
    if (!parsed.success) {
      setInvalid(parsed.error.issues.some((issue) => issue.message === invalidNameCode));
      return;
    }
    const changed = <Value,>(next: Value, before: Value) => (next === before ? undefined : next);
    const changes: UpdateList = {
      name: changed(parsed.data.name, editing.name),
      kind: changed(parsed.data.kind, editing.kind),
      icon: changed(parsed.data.icon, editing.icon),
      color: changed(parsed.data.color, editing.color),
      hideCheckboxes: changed(parsed.data.hideCheckboxes, editing.hideCheckboxes),
      showTotal: changed(parsed.data.showTotal, editing.showTotal),
    };
    onDone();
    if (Object.values(changes).some((value) => value !== undefined)) {
      update.mutate({ listId: editing.id, changes });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (list !== undefined) {
      save(list);
      return;
    }
    if (describing) {
      const parsed = describeListSchema.safeParse({ id: newId(), description: described });
      if (!parsed.success) return;
      description.mutate(parsed.data, { onSuccess: show });
      return;
    }
    const parsed = createListSchema.safeParse({ id: newId(), name, kind, icon, color });
    if (!parsed.success) {
      setInvalid(parsed.error.issues.some((issue) => issue.message === invalidNameCode));
      return;
    }
    setInvalid(false);
    creation.mutate(parsed.data, { onSuccess: show });
  }

  const problem = describing
    ? description.isError
      ? aiFailure(t, locale, description.error, "lists.describeFailed")
      : undefined
    : creation.isError
      ? t(saveFailure(creation.error))
      : undefined;

  return (
    <>
      <DialogHeader>
        <DialogTitle id={titleId}>
          {t(list === undefined ? "lists.new" : "editList.title")}
        </DialogTitle>
      </DialogHeader>
      <form noValidate onSubmit={submit} aria-labelledby={titleId} className="grid gap-6">
        {list === undefined ? (
          <ToggleGroup
            aria-label={t("lists.new")}
            value={[way]}
            deselectable={false}
            variant="outline"
            className="w-full"
            onValueChange={(next) => {
              const chosen = ways.find((option) => option === next[0]);
              if (chosen) setWay(chosen);
            }}
          >
            {ways.map((option) => (
              <ToggleGroupItem key={option} value={option} className="flex-1">
                {t(option === "name" ? "listForm.byName" : "listForm.byDescription")}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
        {describing ? (
          <Input
            ref={field}
            value={described}
            readOnly={description.isPending}
            onChange={(event) => {
              setDescribed(event.currentTarget.value);
              if (description.isError) description.reset();
            }}
            aria-label={t("lists.description")}
            placeholder={t("lists.descriptionPlaceholder")}
            autoComplete="off"
          />
        ) : (
          <>
            <Field data-invalid={invalid || undefined}>
              <FieldLabel htmlFor={nameId}>{t("listForm.name")}</FieldLabel>
              <Input
                ref={field}
                id={nameId}
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setInvalid(false);
                }}
                placeholder={list === undefined ? t("lists.namePlaceholder") : undefined}
                aria-invalid={invalid || undefined}
                aria-description={invalid ? t("lists.invalidName") : undefined}
                autoComplete="off"
              />
              {invalid ? (
                <p role="alert" className="text-sm text-destructive">
                  {t("lists.invalidName")}
                </p>
              ) : null}
            </Field>
            <FieldSet>
              <FieldLegend variant="label">{t("try.kinds")}</FieldLegend>
              <RadioChoice
                label={t("try.kinds")}
                value={kind}
                options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
                onValueChange={setKind}
              />
              {list === undefined ? null : (
                <p className="text-sm text-muted-foreground">{t("editList.kindChange")}</p>
              )}
            </FieldSet>
            <FieldSet>
              <FieldLegend variant="label">{t("editList.icon")}</FieldLegend>
              <ChoiceGrid
                label={t("editList.icon")}
                value={icon}
                options={listIcons.map((value) => ({
                  value,
                  label: t(`listIcon.${value}`),
                  content: <ListGlyph glyph={value} />,
                }))}
                onValueChange={setIcon}
              />
            </FieldSet>
            <FieldSet>
              <FieldLegend variant="label">{t("editList.color")}</FieldLegend>
              <ChoiceGrid
                label={t("editList.color")}
                value={color}
                options={listColors.map((value) => ({
                  value,
                  label: t(`listColor.${value}`),
                  content: <ToneDot tone={value} />,
                }))}
                onValueChange={setColor}
              />
            </FieldSet>
            {list === undefined ? null : (
              <div className="grid gap-4">
                {kind === "kanban" ? null : (
                  <SwitchField
                    label={t("editList.hideCheckboxes")}
                    checked={hideCheckboxes}
                    onCheckedChange={setHideCheckboxes}
                  />
                )}
                {kind === "calculator" || kind === "multi" ? (
                  <SwitchField
                    label={t("editList.showTotal")}
                    checked={showTotal}
                    onCheckedChange={setShowTotal}
                  />
                ) : null}
              </div>
            )}
          </>
        )}
        {problem === undefined ? null : (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("list.cancel")}
          </Button>
          <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
            <BusyLabel busy={description.isPending}>
              {t(list === undefined ? "listForm.create" : "list.save")}
            </BusyLabel>
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
