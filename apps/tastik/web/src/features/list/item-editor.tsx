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
import { useForm, useStore } from "@tanstack/react-form";
import { useRef, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { NewTagField } from "./new-tag-field.tsx";
import { attachable, ItemAttachments } from "./item-attachments.tsx";
import { useIncomingFiles } from "../../ui/incoming-files.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { NumberField } from "../../ui/number-field.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Confirm } from "../../ui/confirm.tsx";
import { CopyIcon, Trash2Icon, XIcon } from "../../ui/icons.ts";
import { Button, fieldErrors, hasError, IconButton } from "@quintal/ui/web";
import { SidePanel } from "../../ui/motion.tsx";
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

function kindValues(item: Item | undefined): Pick<Draft, "count" | "step" | "amount" | "stage"> {
  const { stepper, calculator, kanban } = newItemDefaults;
  const unset = {
    count: stepper.count,
    step: stepper.step,
    amount: calculator.amount,
    stage: kanban.stage,
  };
  switch (item?.kind) {
    case "stepper":
      return { ...unset, count: item.count, step: item.step };
    case "calculator":
      return { ...unset, count: item.count, amount: item.amount };
    case "kanban":
      return { ...unset, stage: item.stage };
    default:
      return unset;
  }
}

function draftOf(item: Item | undefined, list: ListDetail, tagId?: string, name?: string): Draft {
  const kind = item?.kind ?? (list.kind === "multi" ? "simple" : list.kind);
  return {
    name: item?.name ?? name ?? "",
    notes: item?.notes ?? "",
    url: item?.url ?? "",
    tagId: item?.tagId ?? tagId ?? null,
    kind,
    ...kindValues(item),
  };
}

function kindFields(draft: Draft): Pick<UpdateItem, "count" | "step" | "amount" | "stage"> {
  switch (draft.kind) {
    case "stepper":
      return { count: draft.count ?? undefined, step: draft.step ?? undefined };
    case "calculator":
      return { count: draft.count ?? undefined, amount: draft.amount ?? undefined };
    case "kanban":
      return { stage: draft.stage };
    case "simple":
      return {};
  }
}

function changesFrom(item: Item, before: Draft, after: Draft): UpdateItem {
  const converted = after.kind !== before.kind;
  const { count, step, amount, stage } = kindFields(after);
  const previous = kindFields(before);
  const url = after.url.trim() === "" ? null : after.url;
  const changes: UpdateItem = {
    name: after.name !== before.name ? after.name : undefined,
    notes: after.notes !== before.notes ? after.notes : undefined,
    url: url !== item.url ? url : undefined,
    tagId: after.tagId !== before.tagId ? after.tagId : undefined,
    kind: converted ? after.kind : undefined,
    count: converted || count !== previous.count ? count : undefined,
    step: converted || step !== previous.step ? step : undefined,
    amount: converted || amount !== previous.amount ? amount : undefined,
    stage: converted || stage !== previous.stage ? stage : undefined,
  };
  const edited = versionedItemFields.some((field) => changes[field] !== undefined);
  return edited ? { ...changes, version: item.version } : changes;
}

const newItemSchema = createItemSchema.omit({ id: true });

function newItem(list: ListDetail, draft: Draft) {
  return newItemSchema.safeParse({
    name: draft.name,
    notes: draft.notes === "" ? undefined : draft.notes,
    url: draft.url.trim() === "" ? undefined : draft.url,
    tagId: draft.tagId,
    ...(list.kind === "multi" ? { kind: draft.kind } : {}),
    ...kindFields(draft),
  });
}

const numberFields = { stepper: ["count", "step"], calculator: ["amount", "count"] } as const;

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
            onClick={close}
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
  const formElement = useRef<HTMLFormElement>(null);
  useShortcut("mod+s", () => formElement.current?.requestSubmit(), { layer: formElement });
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
  const failure = update.error ?? creation.error;
  const files = useAttachFiles(list.id);
  const { dropping, ...incomingFiles } = useIncomingFiles(
    item === undefined ? undefined : (incoming) => void files.attach(item.id, attachable(incoming)),
  );
  const changes = (editing: Item, draft: Draft) =>
    updateItemSchema.safeParse(changesFrom(original ?? editing, before, draft));

  const form = useForm({
    defaultValues: before,
    validators: {
      onSubmit: ({ value }) =>
        fieldErrors(item === undefined ? newItem(list, value) : changes(item, value)),
    },
    onSubmit: ({ value }) => {
      if (item === undefined) {
        const parsed = newItem(list, value);
        if (!parsed.success) return;
        creation.mutate({ listId: list.id, item: { id: newId(), ...parsed.data } });
        if (another) onSaved();
        else onClose();
        return;
      }
      const parsed = changes(item, value);
      if (!parsed.success) return;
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
    },
  });
  const kind = useStore(form.store, (state) => state.values.kind);
  const invalidNumber = useStore(form.store, (state) =>
    kind === "stepper" || kind === "calculator"
      ? numberFields[kind].some((field) => hasError(state.fieldMeta[field]))
      : false,
  );

  return (
    <form
      ref={formElement}
      noValidate
      {...incomingFiles}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="grid gap-5"
    >
      {changedElsewhere ? (
        <p role="alert" className="text-sm text-destructive">
          {t("list.itemChanged")}
        </p>
      ) : null}
      <form.Field name="name">
        {(field) => {
          const invalid = hasError(field.state.meta);
          return (
            <Field data-invalid={invalid || undefined}>
              <FieldLabel htmlFor="item-name">{t("editItem.name")}</FieldLabel>
              <Input
                id="item-name"
                ref={(element: HTMLInputElement | null) => element?.focus()}
                name={field.name}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? "item-name-error" : undefined}
                autoComplete="off"
              />
              {invalid ? (
                <FieldError id="item-name-error">{t("lists.invalidName")}</FieldError>
              ) : null}
            </Field>
          );
        }}
      </form.Field>
      <form.Field name="notes">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="item-notes">{t("editItem.notes")}</FieldLabel>
            <Textarea
              id="item-notes"
              className="rounded-lg"
              name={field.name}
              value={field.state.value}
              maxLength={limits.notesLength}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              onBlur={field.handleBlur}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="url">
        {(field) => {
          const invalid = hasError(field.state.meta);
          return (
            <Field data-invalid={invalid || undefined}>
              <FieldLabel htmlFor="item-link">{t("editItem.link")}</FieldLabel>
              <Input
                id="item-link"
                type="url"
                inputMode="url"
                placeholder="https://"
                name={field.name}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? "item-link-error" : undefined}
                autoComplete="off"
              />
              {invalid ? (
                <FieldError id="item-link-error">{t("editItem.invalidUrl")}</FieldError>
              ) : null}
            </Field>
          );
        }}
      </form.Field>
      <div className="grid gap-2">
        <span className="text-sm font-medium">{t("editItem.tag")}</span>
        <NewTagField
          listId={list.id}
          picker={
            <form.Field name="tagId">
              {(field) => (
                <MenuSelect
                  label={t("editItem.tag")}
                  value={field.state.value ?? noTag}
                  options={[
                    { value: noTag, label: t("tags.none") },
                    ...list.tags.map((tag) => ({ value: tag.id, label: tag.name })),
                  ]}
                  onValueChange={(chosen) => field.handleChange(chosen === noTag ? null : chosen)}
                />
              )}
            </form.Field>
          }
          onCreated={(created) => form.setFieldValue("tagId", created)}
          onFailed={(failed) =>
            form.setFieldValue("tagId", (current) => (current === failed ? before.tagId : current))
          }
        />
      </div>
      {list.kind === "multi" ? (
        <form.Field name="kind">
          {(field) => (
            <RadioChoice
              label={t("list.itemKind")}
              value={field.state.value}
              options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
              onValueChange={field.handleChange}
            />
          )}
        </form.Field>
      ) : null}
      {kind === "stepper" ? (
        <div className="flex flex-wrap gap-4">
          <form.Field name="count">
            {(field) => (
              <NumberField
                label={t("editItem.count")}
                value={field.state.value}
                locale={locale}
                min={0}
                max={limits.count}
                invalid={hasError(field.state.meta)}
                onValueChange={field.handleChange}
              />
            )}
          </form.Field>
          <form.Field name="step">
            {(field) => (
              <NumberField
                label={t("editItem.step")}
                value={field.state.value}
                locale={locale}
                min={0}
                max={limits.step}
                invalid={hasError(field.state.meta)}
                onValueChange={field.handleChange}
              />
            )}
          </form.Field>
        </div>
      ) : null}
      {kind === "calculator" ? (
        <div className="flex flex-wrap gap-4">
          <form.Field name="amount">
            {(field) => (
              <NumberField
                amount
                label={t("list.amountField")}
                value={field.state.value}
                locale={locale}
                min={-limits.amount}
                max={limits.amount}
                invalid={hasError(field.state.meta)}
                onValueChange={field.handleChange}
              />
            )}
          </form.Field>
          <form.Field name="count">
            {(field) => (
              <NumberField
                label={t("editItem.count")}
                value={field.state.value}
                locale={locale}
                min={0}
                max={limits.count}
                invalid={hasError(field.state.meta)}
                onValueChange={field.handleChange}
              />
            )}
          </form.Field>
        </div>
      ) : null}
      {invalidNumber ? (
        <p role="alert" className="text-sm text-destructive">
          {t("error.invalidNumber")}
        </p>
      ) : null}
      {kind === "kanban" ? (
        <form.Field name="stage">
          {(field) => (
            <RadioChoice
              label={t("editItem.stage")}
              value={field.state.value}
              options={stages.map((value) => ({ value, label: t(`try.stage.${value}`) }))}
              onValueChange={field.handleChange}
            />
          )}
        </form.Field>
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
      <DialogFooter className="flex-row items-center">
        {item === undefined ? null : (
          <div className="flex gap-1">
            <IconButton
              label={t("item.duplicate")}
              className="text-muted-foreground"
              loading={duplication.isPending}
              onClick={() => (hasFiles ? setLeavingFiles(true) : void duplicate())}
            >
              <CopyIcon />
            </IconButton>
            <IconButton
              label={t("item.delete")}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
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
        <Button
          type="submit"
          className="ml-auto"
          aria-label={item === undefined ? t("editItem.create") : undefined}
          disabled={duplication.isPending}
          loading={update.isPending}
        >
          {item === undefined ? t("try.add") : t("list.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
