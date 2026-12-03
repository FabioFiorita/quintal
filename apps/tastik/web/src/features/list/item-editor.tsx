import {
  TastikApiError,
  useCreateItem,
  useCreateTag,
  useDeleteItem,
  useNewId,
  useUpdateItem,
} from "@tastik/client";
import {
  createItemSchema,
  createTagSchema,
  invalidNameCode,
  invalidUrlCode,
  itemKinds,
  limits,
  newItemDefaults,
  stages,
  updateItemSchema,
  versionedItemFields,
  type Item,
  type ItemKind,
  type ListDetail,
  type Stage,
  type UpdateItem,
} from "@tastik/contracts";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { NumberField } from "../../ui/number-field.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/shadcn/dialog.tsx";
import { Field, FieldError, FieldLabel } from "../../ui/shadcn/field.tsx";
import { Input } from "../../ui/shadcn/input.tsx";
import { Textarea } from "../../ui/shadcn/textarea.tsx";
import { SwitchField } from "../../ui/switch-field.tsx";

export type Editing = { itemId: string } | { itemId?: undefined };

interface Draft {
  readonly name: string;
  readonly notes: string;
  readonly url: string;
  readonly tagId: string | null;
  readonly kind: ItemKind;
  readonly count: number | null;
  readonly step: number | null;
  readonly amount: number | null;
  readonly stage: Stage;
}

const noTag = "none";

function draftOf(item: Item | undefined, list: ListDetail): Draft {
  const kind = item?.kind ?? (list.kind === "multi" ? "simple" : list.kind);
  return {
    name: item?.name ?? "",
    notes: item?.notes ?? "",
    url: item?.url ?? "",
    tagId: item?.tagId ?? null,
    kind,
    count: item?.kind === "stepper" ? item.count : newItemDefaults.stepper.count,
    step: item?.kind === "stepper" ? item.step : newItemDefaults.stepper.step,
    amount: item?.kind === "calculator" ? item.amount : newItemDefaults.calculator.amount,
    stage: item?.kind === "kanban" ? item.stage : newItemDefaults.kanban.stage,
  };
}

function kindFields(draft: Draft) {
  switch (draft.kind) {
    case "stepper":
      return { count: draft.count ?? undefined, step: draft.step ?? undefined };
    case "calculator":
      return { amount: draft.amount ?? undefined };
    case "kanban":
      return { stage: draft.stage };
    case "simple":
      return {};
  }
}

function changesFrom(item: Item, before: Draft, after: Draft): UpdateItem {
  const fields = kindFields(after);
  const previous = kindFields(before);
  const url = after.url.trim() === "" ? null : after.url;
  const changes: UpdateItem = {
    name: after.name !== before.name ? after.name : undefined,
    notes: after.notes !== before.notes ? after.notes : undefined,
    url: url !== item.url ? url : undefined,
    tagId: after.tagId !== before.tagId ? after.tagId : undefined,
    kind: after.kind !== before.kind ? after.kind : undefined,
    ...Object.fromEntries(
      Object.entries(fields).filter(
        ([field, value]) =>
          after.kind !== before.kind || previous[field as keyof typeof previous] !== value,
      ),
    ),
  };
  const edited = versionedItemFields.some((field) => changes[field] !== undefined);
  return edited ? { ...changes, version: item.version } : changes;
}

export function ItemEditor({
  list,
  editing,
  onClose,
}: {
  list: ListDetail;
  editing: Editing | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [revision, setRevision] = useState(0);
  const [changedElsewhere, setChangedElsewhere] = useState(false);
  const [another, setAnother] = useState(false);
  const item = list.items.find((entry) => entry.id === editing?.itemId);
  const missing = editing?.itemId !== undefined && item === undefined;

  return (
    <Dialog
      open={editing !== null}
      onOpenChange={(open) => {
        if (open) return;
        setChangedElsewhere(false);
        onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(editing?.itemId ? "editItem.title" : "editItem.newTitle")}</DialogTitle>
        </DialogHeader>
        {missing ? (
          <p role="alert" className="text-sm text-destructive">
            {t("error.itemNotFound")}
          </p>
        ) : editing === null ? null : (
          <ItemForm
            key={`${editing.itemId ?? "new"}-${revision}-${changedElsewhere ? item?.version : ""}`}
            list={list}
            item={item}
            changedElsewhere={changedElsewhere}
            another={another}
            onAnotherChange={setAnother}
            onChangedElsewhere={() => {
              setChangedElsewhere(true);
              setRevision((current) => current + 1);
            }}
            onSaved={() => {
              setChangedElsewhere(false);
              setRevision((current) => current + 1);
            }}
            onClose={() => {
              setChangedElsewhere(false);
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({
  list,
  item,
  changedElsewhere,
  another,
  onAnotherChange,
  onChangedElsewhere,
  onSaved,
  onClose,
}: {
  list: ListDetail;
  item: Item | undefined;
  changedElsewhere: boolean;
  another: boolean;
  onAnotherChange: (another: boolean) => void;
  onChangedElsewhere: () => void;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t, locale } = useLanguage();
  const update = useUpdateItem();
  const creation = useCreateItem();
  const removal = useDeleteItem();
  const tagCreation = useCreateTag();
  const newId = useNewId();
  const [before] = useState(() => draftOf(item, list));
  const [draft, setDraft] = useState(before);
  const [newTag, setNewTag] = useState("");
  const [problems, setProblems] = useState<{ name?: boolean; url?: boolean; number?: boolean }>({});
  const edit = (changes: Partial<Draft>) => {
    setProblems({});
    setDraft((current) => ({ ...current, ...changes }));
  };
  const failure = update.error ?? creation.error;

  function check(issues: readonly { message: string; path: PropertyKey[] }[]) {
    setProblems({
      name: issues.some((issue) => issue.message === invalidNameCode),
      url: issues.some((issue) => issue.message === invalidUrlCode),
      number: issues.some((issue) => ["count", "step", "amount"].includes(String(issue.path[0]))),
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (item === undefined) {
      const parsed = createItemSchema.safeParse({
        id: newId(),
        name: draft.name,
        notes: draft.notes === "" ? undefined : draft.notes,
        url: draft.url.trim() === "" ? undefined : draft.url,
        tagId: draft.tagId,
        ...(list.kind === "multi" ? { kind: draft.kind } : {}),
        ...kindFields(draft),
      });
      if (!parsed.success) return check(parsed.error.issues);
      creation.mutate({ listId: list.id, item: parsed.data });
      if (another) onSaved();
      else onClose();
      return;
    }
    const parsed = updateItemSchema.safeParse(changesFrom(item, before, draft));
    if (!parsed.success) return check(parsed.error.issues);
    update.mutate(
      { listId: list.id, itemId: item.id, changes: parsed.data },
      {
        onSuccess: onClose,
        onError: (error) => {
          if (error instanceof TastikApiError && error.body.error === "item_changed") {
            onChangedElsewhere();
          }
        },
      },
    );
  }

  function addTag() {
    const parsed = createTagSchema.safeParse({ id: newId(), name: newTag });
    if (!parsed.success) return;
    tagCreation.mutate({ listId: list.id, tag: parsed.data });
    edit({ tagId: parsed.data.id });
    setNewTag("");
  }

  return (
    <form noValidate onSubmit={save} className="grid gap-5">
      {changedElsewhere ? (
        <p role="alert" className="text-sm text-destructive">
          {t("list.itemChanged")}
        </p>
      ) : null}
      <Field data-invalid={problems.name || undefined}>
        <FieldLabel htmlFor="item-name">{t("editItem.name")}</FieldLabel>
        <Input
          id="item-name"
          ref={(element: HTMLInputElement | null) => element?.focus()}
          value={draft.name}
          onChange={(event) => edit({ name: event.currentTarget.value })}
          aria-invalid={problems.name || undefined}
          autoComplete="off"
        />
        {problems.name ? <FieldError>{t("lists.invalidName")}</FieldError> : null}
      </Field>
      <Field>
        <FieldLabel htmlFor="item-notes">{t("editItem.notes")}</FieldLabel>
        <Textarea
          id="item-notes"
          value={draft.notes}
          maxLength={limits.notesLength}
          onChange={(event) => edit({ notes: event.currentTarget.value })}
        />
      </Field>
      <Field data-invalid={problems.url || undefined}>
        <FieldLabel htmlFor="item-link">{t("editItem.link")}</FieldLabel>
        <Input
          id="item-link"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={draft.url}
          onChange={(event) => edit({ url: event.currentTarget.value })}
          aria-invalid={problems.url || undefined}
          autoComplete="off"
        />
        {problems.url ? <FieldError>{t("editItem.invalidUrl")}</FieldError> : null}
      </Field>
      <div className="grid gap-2">
        <span className="text-sm font-medium">{t("editItem.tag")}</span>
        <div className="flex flex-wrap gap-2">
          <MenuSelect
            label={t("editItem.tag")}
            value={draft.tagId ?? noTag}
            options={[
              { value: noTag, label: t("tags.none") },
              ...list.tags.map((tag) => ({ value: tag.id, label: tag.name })),
            ]}
            onValueChange={(tagId) => edit({ tagId: tagId === noTag ? null : tagId })}
          />
          <Input
            value={newTag}
            onChange={(event) => setNewTag(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              addTag();
            }}
            aria-label={t("tags.new")}
            placeholder={t("tags.new")}
            autoComplete="off"
            className="w-40 flex-1"
          />
          <Button type="button" variant="outline" onClick={addTag}>
            {t("tags.add")}
          </Button>
        </div>
        {tagCreation.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {t(saveFailure(tagCreation.error))}
          </p>
        ) : null}
      </div>
      {list.kind === "multi" ? (
        <RadioChoice
          label={t("list.itemKind")}
          value={draft.kind}
          options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
          onValueChange={(kind) => edit({ kind })}
        />
      ) : null}
      {draft.kind === "stepper" ? (
        <div className="flex flex-wrap gap-4">
          <NumberField
            label={t("editItem.count")}
            value={draft.count}
            locale={locale}
            min={0}
            max={limits.count}
            invalid={problems.number}
            onValueChange={(count) => edit({ count })}
          />
          <NumberField
            label={t("editItem.step")}
            value={draft.step}
            locale={locale}
            min={0}
            max={limits.step}
            invalid={problems.number}
            onValueChange={(step) => edit({ step })}
          />
        </div>
      ) : null}
      {draft.kind === "calculator" ? (
        <NumberField
          label={t("list.amountField")}
          value={draft.amount}
          locale={locale}
          min={-limits.amount}
          max={limits.amount}
          invalid={problems.number}
          onValueChange={(amount) => edit({ amount })}
        />
      ) : null}
      {problems.number ? (
        <p role="alert" className="text-sm text-destructive">
          {t("error.invalidNumber")}
        </p>
      ) : null}
      {draft.kind === "kanban" ? (
        <RadioChoice
          label={t("editItem.stage")}
          value={draft.stage}
          options={stages.map((value) => ({ value, label: t(`try.stage.${value}`) }))}
          onValueChange={(stage) => edit({ stage })}
        />
      ) : null}
      {item === undefined ? (
        <SwitchField
          label={t("editItem.createAnother")}
          checked={another}
          onCheckedChange={onAnotherChange}
        />
      ) : null}
      {failure && !changedElsewhere ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(failure))}
        </p>
      ) : null}
      <DialogFooter className="sm:justify-between">
        {item === undefined ? (
          <span />
        ) : (
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              removal.mutate({ listId: list.id, itemId: item.id });
              onClose();
            }}
          >
            {t("item.delete")}
          </Button>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("list.cancel")}
          </Button>
          <Button type="submit" disabled={update.isPending}>
            {item === undefined ? t("editItem.create") : t("list.save")}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
