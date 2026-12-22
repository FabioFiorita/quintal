import {
  listEdits,
  useCreateList,
  useNewId,
  useUpdateList,
  useV4ActiveLists,
} from "@tastik/client";
import {
  createListSchema,
  listColors,
  listIcons,
  listKinds,
  listSettingsFor,
  newListDefaults,
  updateListSchema,
  type ListColor,
  type ListDetail,
  type ListIcon,
  type ListKind,
} from "@tastik/contracts";
import { useForm, useSelector } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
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
import { useDiscardChanges } from "../../ui/discard-changes.tsx";
import { useUnsaved, type SetUnsaved } from "../../ui/hooks/unsaved.ts";
import { Button, fieldErrors, hasError, TextField } from "@quintal/ui/web";
import { FieldLegend, FieldSet } from "@quintal/ui/shadcn/field";
import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";
import { useAiFeatures } from "../ai/consent.tsx";
import { saveFailure } from "../saving.ts";
import { ListChat } from "./list-chat.tsx";

const ways = ["describe", "name"] as const;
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
  const aiFeatures = useAiFeatures();
  const field = useRef<HTMLInputElement>(null);
  const discard = useDiscardChanges();
  const close = () => onOpenChange(false);
  const form = {
    field,
    ask: discard.ask,
    discards: discard.discards,
    setUnsaved: discard.setUnsaved,
    onDone: () => discard.leave(close),
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : discard.ask(close))}
      closeOnOutsidePress={false}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        closeLabel={t("app.close")}
        initialFocus={() => field.current}
      >
        {list === undefined ? (
          <NewList aiFeatures={aiFeatures} {...form} />
        ) : (
          <ListForm list={list} {...form} />
        )}
        {discard.question}
      </DialogContent>
    </Dialog>
  );
}

const newListSchema = createListSchema.omit({ id: true });

interface ListValues {
  readonly name: string;
  readonly kind: ListKind;
  readonly icon: ListIcon;
  readonly color: ListColor;
  readonly hideCheckboxes: boolean;
  readonly showTotal: boolean | null;
}

function startingValues(list: ListDetail | undefined): ListValues {
  return {
    name: list?.name ?? "",
    kind: list?.kind ?? "simple",
    icon: list?.icon ?? newListDefaults.icon,
    color: list?.color ?? newListDefaults.color,
    hideCheckboxes: list?.hideCheckboxes ?? newListDefaults.hideCheckboxes,
    showTotal:
      list && (list.showTotal || listSettingsFor(list.kind).showTotal) ? list.showTotal : null,
  };
}

function newList(values: ListValues) {
  const { name, kind, icon, color, hideCheckboxes, showTotal } = values;
  const applies = listSettingsFor(kind);
  return {
    name,
    kind,
    icon,
    color,
    hideCheckboxes: applies.hideCheckboxes ? hideCheckboxes : undefined,
    showTotal: applies.showTotal ? (showTotal ?? undefined) : undefined,
  };
}

function editedList({ name, kind, icon, color, hideCheckboxes, showTotal }: ListValues) {
  return {
    name: name.trim(),
    kind,
    icon,
    color,
    hideCheckboxes,
    showTotal: showTotal ?? (listSettingsFor(kind).showsTotalWhenNew ? true : undefined),
  };
}

function checkList(values: ListValues, list: ListDetail | undefined) {
  if (list !== undefined) return updateListSchema.safeParse(editedList(values));
  return newListSchema.safeParse(newList(values));
}

function useShowCreated(onDone: () => void) {
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  return (created: { id: string; kind: ListKind }) => {
    onDone();
    analytics.listCreated(created.kind);
    void navigate({ to: "/lists/$listId", params: { listId: created.id } });
  };
}

type Ask = (go: () => void) => void;

interface ListFormProps {
  list?: ListDetail;
  field: RefObject<HTMLInputElement | null>;
  setUnsaved: SetUnsaved;
  onDone: () => void;
}

function useListForm({ list, setUnsaved, onDone }: Omit<ListFormProps, "field">) {
  const creation = useCreateList();
  const newId = useNewId();
  const showCreated = useShowCreated(onDone);
  const update = useUpdateList();
  const [original] = useState(list);
  const form = useForm({
    defaultValues: startingValues(list),
    validators: {
      onSubmit: ({ value }) => fieldErrors(checkList(value, list)),
    },
    onSubmit: ({ value }) => {
      if (original === undefined) {
        creation.mutate({ id: newId(), ...newList(value) }, { onSuccess: showCreated });
        return;
      }
      const changes = listEdits(original, editedList(value));
      onDone();
      if (Object.values(changes).some((change) => change !== undefined)) {
        update.mutate({ listId: original.id, changes });
      }
    },
  });
  useUnsaved(
    useSelector(form.store, ({ values, isDefaultValue }) =>
      list === undefined ? values.name.trim() !== "" : !isDefaultValue,
    ),
    setUnsaved,
  );
  return { form, creation };
}

type ListFormApi = ReturnType<typeof useListForm>["form"];
function NewList({
  aiFeatures,
  ask,
  discards,
  field,
  setUnsaved,
  onDone,
}: Omit<ListFormProps, "list"> & { aiFeatures: boolean; ask: Ask; discards: number }) {
  const { t } = useLanguage();
  const freeLists = useV4ActiveLists().data;
  const showCreated = useShowCreated(onDone);
  const [chosenWay, setWay] = useState<Way>(freeLists ? "name" : "describe");
  const way = aiFeatures ? chosenWay : "name";
  const wayChoice = aiFeatures ? (
    <ToggleGroup
      aria-label={t("lists.new")}
      value={[way]}
      deselectable={false}
      variant="outline"
      className="w-full"
      onValueChange={(next) => {
        const chosen = ways.find((option) => option === next[0]);
        if (chosen) ask(() => setWay(chosen));
      }}
    >
      {ways.map((option) => (
        <ToggleGroupItem key={option} value={option} className="flex-1">
          {t(option === "name" ? "listForm.byName" : "listForm.byDescription")}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  ) : null;

  if (way === "name") {
    return (
      <ListForm key={discards} field={field} setUnsaved={setUnsaved} onDone={onDone}>
        {wayChoice}
      </ListForm>
    );
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("lists.new")}</DialogTitle>
      </DialogHeader>
      {wayChoice}
      <ListChat
        key={discards}
        field={field}
        setUnsaved={setUnsaved}
        onNameIt={() => setWay("name")}
        onCreated={showCreated}
      />
    </>
  );
}

function LookFields({ form }: { form: ListFormApi }) {
  const { t } = useLanguage();
  return (
    <>
      <FieldSet>
        <FieldLegend variant="label">{t("editList.icon")}</FieldLegend>
        <form.Field name="icon">
          {(choice) => (
            <ChoiceGrid
              label={t("editList.icon")}
              value={choice.state.value}
              options={listIcons.map((value) => ({
                value,
                label: t(`listIcon.${value}`),
                content: <ListGlyph glyph={value} />,
              }))}
              onValueChange={choice.handleChange}
            />
          )}
        </form.Field>
      </FieldSet>
      <FieldSet>
        <FieldLegend variant="label">{t("editList.color")}</FieldLegend>
        <form.Field name="color">
          {(choice) => (
            <ChoiceGrid
              label={t("editList.color")}
              value={choice.state.value}
              options={listColors.map((value) => ({
                value,
                label: t(`listColor.${value}`),
                content: <ToneDot tone={value} />,
              }))}
              onValueChange={choice.handleChange}
            />
          )}
        </form.Field>
      </FieldSet>
    </>
  );
}

function SettingFields({ form }: { form: ListFormApi }) {
  const { t } = useLanguage();
  const applies = listSettingsFor(useSelector(form.store, (state) => state.values.kind));
  if (!applies.hideCheckboxes && !applies.showTotal) return null;
  return (
    <div className="grid gap-4">
      {applies.hideCheckboxes ? (
        <form.Field name="hideCheckboxes">
          {(toggle) => (
            <SwitchField
              label={t("editList.hideCheckboxes")}
              checked={toggle.state.value}
              onCheckedChange={toggle.handleChange}
            />
          )}
        </form.Field>
      ) : null}
      {applies.showTotal ? (
        <form.Field name="showTotal">
          {(toggle) => (
            <SwitchField
              label={t("editList.showTotal")}
              checked={toggle.state.value ?? applies.showsTotalWhenNew}
              onCheckedChange={toggle.handleChange}
            />
          )}
        </form.Field>
      ) : null}
    </div>
  );
}

function ListForm({
  list,
  field,
  setUnsaved,
  onDone,
  children,
}: ListFormProps & { children?: ReactNode }) {
  const { t } = useLanguage();
  const { form, creation } = useListForm({ list, setUnsaved, onDone });
  const freeLists = useV4ActiveLists().data;
  const canCustomize = !freeLists || list?.role === "editor";
  const titleId = useId();

  return (
    <>
      <DialogHeader>
        <DialogTitle id={titleId}>
          {t(list === undefined ? "lists.new" : "editList.title")}
        </DialogTitle>
      </DialogHeader>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!creation.isPending) void form.handleSubmit();
        }}
        aria-labelledby={titleId}
        className="grid gap-6"
      >
        {children}
        <form.Field name="name">
          {(name) => (
            <TextField
              ref={field}
              label={t("listForm.name")}
              type="name"
              autoComplete="off"
              placeholder={list === undefined ? t("lists.namePlaceholder") : undefined}
              value={name.state.value}
              onChange={name.handleChange}
              error={hasError(name.state.meta) ? t("lists.invalidName") : undefined}
            />
          )}
        </form.Field>
        <FieldSet>
          <FieldLegend variant="label">{t("try.kinds")}</FieldLegend>
          <form.Field name="kind">
            {(choice) => (
              <RadioChoice
                label={t("try.kinds")}
                value={choice.state.value}
                options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
                onValueChange={choice.handleChange}
              />
            )}
          </form.Field>
          {list === undefined ? null : (
            <p className="text-sm text-muted-foreground">{t("editList.kindChange")}</p>
          )}
        </FieldSet>
        {canCustomize ? <LookFields form={form} /> : null}
        <SettingFields form={form} />
        {creation.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {t(saveFailure(creation.error))}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="submit" loading={creation.isPending}>
            {t(list === undefined ? "listForm.create" : "list.save")}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
