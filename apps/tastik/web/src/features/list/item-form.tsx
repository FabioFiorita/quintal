import {
  attachmentBadge,
  TastikApiError,
  useAttachFiles,
  useCreateItem,
  useDuplicateItem,
  useNewId,
  useUpdateItem,
} from "@tastik/client";
import { itemKinds, limits, stages, type Item, type ListDetail } from "@tastik/contracts";
import { useForm, useSelector } from "@tanstack/react-form";
import { useRef, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { saveFailure } from "../saving.ts";
import { changesFrom, draftOf, parseNewItem, type Draft } from "./item-draft.ts";
import { NewTagField } from "./new-tag-field.tsx";
import { useDeleteWithUndo } from "./undo.tsx";
import { attachable, ItemAttachments } from "./item-attachments.tsx";
import { useIncomingFiles } from "../../ui/incoming-files.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { NumberField } from "../../ui/number-field.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Confirm } from "../../ui/confirm.tsx";
import { CopyIcon, Trash2Icon } from "../../ui/icons.ts";
import { Button, fieldErrors, hasError, IconButton, TextField } from "@quintal/ui/web";
import { DialogFooter } from "../../ui/dialog.tsx";
import { Field, FieldLabel } from "@quintal/ui/shadcn/field";
import { Textarea } from "@quintal/ui/shadcn/textarea";
import { SwitchField } from "../../ui/switch-field.tsx";
import { useUnsaved, type SetUnsaved } from "../../ui/hooks/unsaved.ts";

const noTag = "none";

interface ItemFormProps {
  update: ReturnType<typeof useUpdateItem>;
  list: ListDetail;
  item: Item | undefined;
  tagId: string | undefined;
  name: string | undefined;
  changedElsewhere: boolean;
  another: boolean;
  onAnotherChange: (another: boolean) => void;
  setUnsaved: SetUnsaved;
  onChangedElsewhere: () => void;
  onSaved: () => void;
  onLeave: () => void;
  onClose: () => void;
}

export function ItemForm(props: ItemFormProps) {
  const { update, list, item, name, changedElsewhere, another, onAnotherChange, onClose } = props;
  const { t } = useLanguage();
  const formElement = useRef<HTMLFormElement>(null);
  useShortcut("mod+s", () => formElement.current?.requestSubmit(), { layer: formElement });
  const duplication = useDuplicateItem();
  const { form, failure } = useItemForm(props);
  const edited = useSelector(form.store, (state) => !state.isDefaultValue);
  useUnsaved((edited || Boolean(name)) && !update.isPending, props.setUnsaved);
  const files = useAttachFiles(list.id);
  const { dropping, ...incomingFiles } = useIncomingFiles(
    item === undefined ? undefined : (incoming) => void files.attach(item.id, attachable(incoming)),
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
        {(field) => (
          <TextField
            label={t("editItem.name")}
            type="name"
            autoComplete="off"
            value={field.state.value}
            onChange={field.handleChange}
            error={hasError(field.state.meta) ? t("lists.invalidName") : undefined}
            focusOnMount
          />
        )}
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
        {(field) => (
          <TextField
            label={t("editItem.link")}
            type="url"
            autoComplete="off"
            placeholder="https://"
            value={field.state.value}
            onChange={field.handleChange}
            error={hasError(field.state.meta) ? t("editItem.invalidUrl") : undefined}
          />
        )}
      </form.Field>
      <TagChoice form={form} list={list} />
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
      <KindFields form={form} />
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
          <CopyOrDelete
            list={list}
            item={item}
            duplication={duplication}
            onLeave={props.onLeave}
            onClose={onClose}
          />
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

function useItemForm({
  update,
  list,
  item,
  tagId,
  name,
  another,
  onChangedElsewhere,
  onSaved,
  onClose,
}: ItemFormProps) {
  const creation = useCreateItem();
  const newId = useNewId();
  const [original] = useState(item);
  const [before] = useState(() => draftOf(item, list, tagId, name));
  const changes = (editing: Item, draft: Draft) => changesFrom(original ?? editing, draft);

  const form = useForm({
    defaultValues: before,
    validators: {
      onSubmit: ({ value }) =>
        fieldErrors(item === undefined ? parseNewItem(list, value) : changes(item, value)),
    },
    onSubmit: ({ value }) => {
      if (item === undefined) {
        const parsed = parseNewItem(list, value);
        if (!parsed.success) return;
        creation.mutate({ listId: list.id, item: { id: newId(), ...parsed.data } });
        if (another) onSaved();
        else onClose();
        return;
      }
      const parsed = changes(item, value);
      if (!parsed.success) return;
      const edit = { listId: list.id, itemId: item.id, changes: parsed.data };
      if (parsed.data.version === undefined) {
        update.mutate(edit);
        onClose();
        return;
      }
      update.mutate(edit, {
        onSuccess: onClose,
        onError: (error) => {
          if (error instanceof TastikApiError && error.body.error === "item_changed") {
            onChangedElsewhere();
          }
        },
      });
    },
  });
  return { form, failure: update.error ?? creation.error };
}

type ItemFormApi = ReturnType<typeof useItemForm>["form"];

const numberFields = { stepper: ["count", "step"], calculator: ["amount", "count"] } as const;

function KindFields({ form }: { form: ItemFormApi }) {
  const { t, locale } = useLanguage();
  const kind = useSelector(form.store, (state) => state.values.kind);
  const invalidNumber = useSelector(form.store, (state) =>
    kind === "stepper" || kind === "calculator"
      ? numberFields[kind].some((field) => hasError(state.fieldMeta[field]))
      : false,
  );
  if (kind === "simple") return null;
  if (kind === "kanban") {
    return (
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
    );
  }
  const count = (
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
  );
  return (
    <>
      <div key={kind} className="flex flex-wrap gap-4">
        {kind === "stepper" ? (
          <>
            {count}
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
          </>
        ) : (
          <>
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
            {count}
          </>
        )}
      </div>
      {invalidNumber ? (
        <p role="alert" className="text-sm text-destructive">
          {t("error.invalidNumber")}
        </p>
      ) : null}
    </>
  );
}

function TagChoice({ form, list }: { form: ItemFormApi; list: ListDetail }) {
  const { t } = useLanguage();
  const startingTag = form.options.defaultValues?.tagId ?? null;
  return (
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
          form.setFieldValue("tagId", (current) => (current === failed ? startingTag : current))
        }
      />
    </div>
  );
}

function CopyOrDelete({
  list,
  item,
  duplication,
  onLeave,
  onClose,
}: {
  list: ListDetail;
  item: Item;
  duplication: ReturnType<typeof useDuplicateItem>;
  onLeave: () => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const remove = useDeleteWithUndo(list.id);
  const newId = useNewId();
  const [leavingFiles, setLeavingFiles] = useState(false);
  const hasFiles = attachmentBadge(list.attachments, item.id) !== undefined;
  const duplicate = () =>
    duplication
      .mutateAsync({ listId: list.id, itemId: item.id, copy: { id: newId() } })
      .then(onLeave, () => undefined);
  return (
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
          remove(item.id);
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
  );
}
