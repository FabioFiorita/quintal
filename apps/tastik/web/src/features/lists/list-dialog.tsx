import {
  useCreateList,
  useDescribeList,
  useNewId,
  useUpdateList,
  useV4ActiveLists,
} from "@tastik/client";
import {
  createListSchema,
  describeListSchema,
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
  type UpdateList,
} from "@tastik/contracts";
import { useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, type RefObject } from "react";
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
import { fieldErrors, hasError } from "../../ui/form.ts";
import { SwitchField } from "../../ui/switch-field.tsx";
import { Button } from "@quintal/ui/web";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@quintal/ui/shadcn/field";
import { Input } from "@quintal/ui/shadcn/input";
import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";
import { useAiConsent, useAiFeatures } from "../ai/consent.tsx";
import { useDictationField } from "../dictation/field.tsx";
import { aiFailure, saveFailure } from "../saving.ts";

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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        closeLabel={t("app.close")}
        initialFocus={() => field.current}
      >
        <ListForm
          aiFeatures={aiFeatures}
          list={list}
          field={field}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

const newListSchema = createListSchema.omit({ id: true });
const describedListSchema = describeListSchema.omit({ id: true });

interface ListValues {
  readonly way: Way;
  readonly description: string;
  readonly name: string;
  readonly kind: ListKind;
  readonly icon: ListIcon;
  readonly color: ListColor;
  readonly hideCheckboxes: boolean;
  readonly showTotal: boolean | null;
}

function newList({ name, kind, icon, color, hideCheckboxes, showTotal }: ListValues) {
  const applies = listSettingsFor(kind);
  return newListSchema.safeParse({
    name,
    kind,
    icon,
    color,
    hideCheckboxes: applies.hideCheckboxes ? hideCheckboxes : undefined,
    showTotal: applies.showTotal ? (showTotal ?? undefined) : undefined,
  });
}
const describedList = ({ description }: ListValues) =>
  describedListSchema.safeParse({ description });
const editedList = ({ name, kind, icon, color, hideCheckboxes, showTotal }: ListValues) =>
  updateListSchema.safeParse({
    name,
    kind,
    icon,
    color,
    hideCheckboxes,
    showTotal: showTotal ?? (listSettingsFor(kind).showsTotalWhenNew ? true : undefined),
  });

function checkList(value: ListValues, list: ListDetail | undefined, aiFeatures: boolean) {
  if (list !== undefined) return editedList(value);
  return aiFeatures && value.way === "describe" ? describedList(value) : newList(value);
}

function changesTo(editing: ListDetail, next: UpdateList): UpdateList {
  const changed = <Value,>(after: Value, before: Value) => (after === before ? undefined : after);
  return {
    name: changed(next.name, editing.name),
    kind: changed(next.kind, editing.kind),
    icon: changed(next.icon, editing.icon),
    color: changed(next.color, editing.color),
    hideCheckboxes: changed(next.hideCheckboxes, editing.hideCheckboxes),
    showTotal: changed(next.showTotal, editing.showTotal),
  };
}

function ListForm({
  aiFeatures,
  list,
  field,
  onDone,
}: {
  list: ListDetail | undefined;
  aiFeatures: boolean;
  field: RefObject<HTMLInputElement | null>;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  const creation = useCreateList();
  const describeList = useDescribeList();
  const update = useUpdateList();
  const newId = useNewId();
  const freeLists = useV4ActiveLists().data;
  const canCustomize = !freeLists || list?.role === "editor";
  const consent = useAiConsent();
  const titleId = useId();
  const nameId = useId();
  const nameErrorId = useId();
  const pending = creation.isPending || describeList.isPending;

  function show(created: { id: string; kind: ListKind }) {
    onDone();
    analytics.listCreated(created.kind);
    void navigate({ to: "/lists/$listId", params: { listId: created.id } });
  }

  const defaultValues: ListValues = {
    way: freeLists ? "name" : "describe",
    description: "",
    name: list?.name ?? "",
    kind: list?.kind ?? "simple",
    icon: list?.icon ?? newListDefaults.icon,
    color: list?.color ?? newListDefaults.color,
    hideCheckboxes: list?.hideCheckboxes ?? newListDefaults.hideCheckboxes,
    showTotal:
      list && (list.showTotal || listSettingsFor(list.kind).showTotal) ? list.showTotal : null,
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: ({ value }) => fieldErrors(checkList(value, list, aiFeatures)) },
    onSubmit: ({ value }) => {
      if (list !== undefined) {
        const parsed = editedList(value);
        if (!parsed.success) return;
        const changes = changesTo(list, parsed.data);
        onDone();
        if (Object.values(changes).some((change) => change !== undefined)) {
          update.mutate({ listId: list.id, changes });
        }
        return;
      }
      if (aiFeatures && value.way === "describe") {
        const parsed = describedList(value);
        if (!parsed.success) return;
        dictation.cancel();
        void consent.afterConsent(() =>
          describeList.mutate({ id: newId(), ...parsed.data }, { onSuccess: show }),
        );
        return;
      }
      const parsed = newList(value);
      if (parsed.success) creation.mutate({ id: newId(), ...parsed.data }, { onSuccess: show });
    },
  });
  const way = useStore(form.store, (state) => state.values.way);
  const description = useStore(form.store, (state) => state.values.description);
  const dictation = useDictationField({
    text: description,
    onText: (heard) => form.setFieldValue("description", heard),
    onStart: () => {
      describeList.reset();
      field.current?.focus();
    },
    disabled: pending,
  });
  const kind = useStore(form.store, (state) => state.values.kind);
  const applies = listSettingsFor(kind);
  const describing = list === undefined && aiFeatures && way === "describe";

  const problem = describing
    ? describeList.isError
      ? aiFailure(t, locale, describeList.error, "lists.describeFailed")
      : dictation.problem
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
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) void form.handleSubmit();
        }}
        aria-labelledby={titleId}
        className="grid gap-6"
      >
        {list === undefined && aiFeatures ? (
          <form.Field name="way">
            {(choice) => (
              <ToggleGroup
                aria-label={t("lists.new")}
                value={[choice.state.value]}
                deselectable={false}
                variant="outline"
                className="w-full"
                onValueChange={(next) => {
                  const chosen = ways.find((option) => option === next[0]);
                  if (!chosen) return;
                  dictation.cancel();
                  dictation.dismiss();
                  choice.handleChange(chosen);
                }}
              >
                {ways.map((option) => (
                  <ToggleGroupItem key={option} value={option} className="flex-1">
                    {t(option === "name" ? "listForm.byName" : "listForm.byDescription")}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          </form.Field>
        ) : null}
        {describing ? (
          <form.Field name="description">
            {(typed) => (
              <div className="relative">
                <Input
                  ref={field}
                  name={typed.name}
                  value={typed.state.value}
                  readOnly={describeList.isPending}
                  onChange={(event) => {
                    typed.handleChange(event.currentTarget.value);
                    dictation.dismiss();
                    if (describeList.isError) describeList.reset();
                  }}
                  onBlur={typed.handleBlur}
                  aria-label={t("lists.description")}
                  placeholder={dictation.placeholder(t("lists.descriptionPlaceholder"))}
                  autoComplete="off"
                  className={dictation.supported ? "pr-10" : undefined}
                />
                {dictation.mic ? (
                  <div className="absolute top-1/2 right-1 -translate-y-1/2">{dictation.mic}</div>
                ) : null}
              </div>
            )}
          </form.Field>
        ) : (
          <>
            <form.Field name="name">
              {(name) => {
                const invalid = hasError(name.state.meta);
                return (
                  <Field data-invalid={invalid || undefined}>
                    <FieldLabel htmlFor={nameId}>{t("listForm.name")}</FieldLabel>
                    <Input
                      ref={field}
                      id={nameId}
                      name={name.name}
                      value={name.state.value}
                      onChange={(event) => name.handleChange(event.currentTarget.value)}
                      onBlur={name.handleBlur}
                      placeholder={list === undefined ? t("lists.namePlaceholder") : undefined}
                      aria-invalid={invalid || undefined}
                      aria-describedby={invalid ? nameErrorId : undefined}
                      autoComplete="off"
                    />
                    {invalid ? (
                      <FieldError id={nameErrorId}>{t("lists.invalidName")}</FieldError>
                    ) : null}
                  </Field>
                );
              }}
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
            {canCustomize ? (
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
            ) : null}
            {applies.hideCheckboxes || applies.showTotal ? (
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
            ) : null}
          </>
        )}
        {problem === undefined ? null : (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <DialogFooter>
          <Button type="submit" loading={pending}>
            {t(list === undefined ? "listForm.create" : "list.save")}
          </Button>
        </DialogFooter>
      </form>
      {consent.dialog}
    </>
  );
}
