import {
  addedByName,
  attachmentBadge,
  TastikApiError,
  useAttachFiles,
  useCreateItem,
  useDeleteItem,
  useDuplicateItem,
  useEditConflict,
  useNewId,
  useUpdateItem,
} from "@tastik/client";
import {
  createItemSchema,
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
import { useRef, useState, type FormEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { NewTagField } from "./new-tag-field.tsx";
import { attachable, ItemAttachments } from "./item-attachments.tsx";
import { useIncomingFiles } from "../../ui/hooks/incoming-files.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { NumberField } from "../../ui/number-field.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Confirm } from "../../ui/confirm.tsx";
import { CopyIcon, PlusIcon, Trash2Icon, XIcon } from "../../ui/icons.ts";
import { IconButton } from "../../ui/icon-button.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { Field, FieldError, FieldLabel } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";
import { Textarea } from "@quintal/ui/shadcn/textarea";
import { SwitchField } from "../../ui/switch-field.tsx";
import { AddedBy } from "../sharing/added-by.tsx";

export type Editing = { itemId: string } | { itemId?: undefined; tagId?: string; name?: string };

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

function draftOf(item: Item | undefined, list: ListDetail, tagId?: string, name?: string): Draft {
  const kind = item?.kind ?? (list.kind === "multi" ? "simple" : list.kind);
  return {
    name: item?.name ?? name ?? "",
    notes: item?.notes ?? "",
    url: item?.url ?? "",
    tagId: item?.tagId ?? tagId ?? null,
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
  me,
  editing,
  docked,
  onClose,
}: {
  list: ListDetail;
  me: string | undefined;
  editing: Editing | null;
  docked: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const update = useUpdateItem();
  const conflict = useEditConflict();
  const [added, setAdded] = useState(0);
  const [another, setAnother] = useState(false);
  const item = list.items.find((entry) => entry.id === editing?.itemId);
  const missing = editing?.itemId !== undefined && item === undefined;

  function close() {
    conflict.reset();
    update.reset();
    onClose();
  }

  useShortcut(docked && editing !== null ? "escape" : null, close, { allowInInput: true });
  const title = t(editing?.itemId ? "editItem.title" : "editItem.newTitle");
  const addedBy = item ? (
    <AddedBy name={addedByName(list, item, me)} className="text-sm text-muted-foreground" />
  ) : null;
  const body = missing ? (
    <p role="alert" className="text-sm text-destructive">
      {t("error.itemNotFound")}
    </p>
  ) : editing === null ? null : (
    <ItemForm
      key={`${editing.itemId ?? "new"}-${added}-${conflict.formKey(item?.version ?? 0)}`}
      update={update}
      list={list}
      item={item}
      tagId={editing.itemId === undefined ? editing.tagId : undefined}
      name={editing.itemId === undefined ? editing.name : undefined}
      changedElsewhere={conflict.changedElsewhere}
      another={another}
      onAnotherChange={setAnother}
      onChangedElsewhere={conflict.reload}
      onSaved={() => setAdded((current) => current + 1)}
      onClose={close}
    />
  );

  if (docked) {
    if (editing === null) return null;
    return (
      <aside
        aria-label={title}
        className="sticky top-0 flex h-svh w-[380px] shrink-0 flex-col border-l bg-background"
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <div className="grid min-w-0 flex-1">
            <h2 className="truncate font-heading text-base font-semibold">{title}</h2>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="-mr-1.5 text-muted-foreground"
            aria-label={t("app.close")}
            title={t("app.close")}
            onClick={close}
          >
            <XIcon />
          </Button>
        </header>
        <div className="grid flex-1 content-start gap-4 overflow-y-auto overscroll-contain px-4 py-4">
          {addedBy}
          {body}
        </div>
      </aside>
    );
  }

  return (
    <Dialog
      open={editing !== null}
      onOpenChange={(open) => {
        if (!open) close();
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

function ItemForm({
  update,
  list,
  item,
  tagId,
  name,
  changedElsewhere,
  another,
  onAnotherChange,
  onChangedElsewhere,
  onSaved,
  onClose,
}: {
  update: ReturnType<typeof useUpdateItem>;
  list: ListDetail;
  item: Item | undefined;
  tagId: string | undefined;
  name: string | undefined;
  changedElsewhere: boolean;
  another: boolean;
  onAnotherChange: (another: boolean) => void;
  onChangedElsewhere: () => void;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t, locale } = useLanguage();
  const creation = useCreateItem();
  const removal = useDeleteItem();
  const newId = useNewId();
  const form = useRef<HTMLFormElement>(null);
  useShortcut("mod+s", () => form.current?.requestSubmit(), { layer: form });
  const [original] = useState(item);
  const [before] = useState(() => draftOf(item, list, tagId, name));
  const duplication = useDuplicateItem();
  const [leavingFiles, setLeavingFiles] = useState(false);
  const hasFiles = item !== undefined && attachmentBadge(list.attachments, item.id) !== undefined;
  const duplicate = () =>
    item === undefined
      ? Promise.resolve()
      : duplication
          .mutateAsync({ listId: list.id, itemId: item.id, copy: { id: newId() } })
          .then(onClose, () => undefined);
  const [draft, setDraft] = useState(before);
  const [addingTag, setAddingTag] = useState(false);
  const [problems, setProblems] = useState<{ name?: boolean; url?: boolean; number?: boolean }>({});
  const edit = (changes: Partial<Draft>) => {
    setProblems({});
    setDraft((current) => ({ ...current, ...changes }));
  };
  const failure = update.error ?? creation.error;
  const files = useAttachFiles(list.id, item?.id ?? "");
  const dropping = useIncomingFiles(
    form,
    item === undefined ? undefined : (incoming) => files.attach(attachable(incoming)),
  );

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
    const parsed = updateItemSchema.safeParse(changesFrom(original ?? item, before, draft));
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

  return (
    <form ref={form} noValidate onSubmit={save} className="grid gap-5">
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
        {addingTag ? (
          <NewTagField
            listId={list.id}
            onCreated={(tagId) => edit({ tagId })}
            onCancel={() => setAddingTag(false)}
          />
        ) : (
          <div className="flex items-center gap-1">
            <MenuSelect
              label={t("editItem.tag")}
              value={draft.tagId ?? noTag}
              options={[
                { value: noTag, label: t("tags.none") },
                ...list.tags.map((tag) => ({ value: tag.id, label: tag.name })),
              ]}
              onValueChange={(tagId) => edit({ tagId: tagId === noTag ? null : tagId })}
            />
            <IconButton
              label={t("tags.new")}
              className="text-muted-foreground"
              onClick={() => setAddingTag(true)}
            >
              <PlusIcon />
            </IconButton>
          </div>
        )}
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
      {item === undefined ? null : (
        <ItemAttachments list={list} itemId={item.id} files={files} dropping={dropping} />
      )}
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
      <DialogFooter className="flex-row items-center justify-between sm:justify-between">
        {item === undefined ? (
          <span />
        ) : (
          <div className="flex gap-1">
            <IconButton
              label={t("item.duplicate")}
              className="text-muted-foreground"
              onClick={() => (hasFiles ? setLeavingFiles(true) : void duplicate())}
            >
              <CopyIcon />
            </IconButton>
            <IconButton
              label={t("item.delete")}
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
              onClick={() => {
                removal.mutate({ listId: list.id, itemId: item.id });
                onClose();
              }}
            >
              <Trash2Icon />
            </IconButton>
            <Confirm
              open={leavingFiles}
              onOpenChange={setLeavingFiles}
              title={t("item.duplicateWithoutFilesTitle", { name: item.name })}
              description={t("item.duplicateWithoutFilesDetail")}
              confirm={t("item.duplicate")}
              cancel={t("list.cancel")}
              destructive={false}
              onConfirm={duplicate}
            />
          </div>
        )}
        <div className="ml-auto flex gap-2">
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
