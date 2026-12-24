import { useBulkItems, useQuickAdd, useNewId, useSmartAddItems } from "@tastik/client";
import {
  createItemSchema,
  itemKinds,
  limits,
  smartAddSchema,
  type Item,
  type ItemKind,
  type ListKind,
} from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useForm, useSelector } from "@tanstack/react-form";
import { useRef, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { PlusIcon, SparklesIcon } from "../../ui/icons.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Button, IconButton } from "@quintal/ui/web";
import { Input } from "@quintal/ui/shadcn/input";
import { useAiConsent, useAiFeatures } from "../ai/consent.tsx";
import { useDictationField } from "../dictation/field.tsx";
import { useAdditionUndo } from "./addition-undo.tsx";
import { aiFailure, saveFailure } from "../saving.ts";

export function AddItemForm({
  listId,
  listKind,
  tagId,
  onDetails,
}: {
  listId: string;
  listKind: ListKind;
  tagId: string | undefined;
  onDetails: (name: string, onOpened: () => void) => void;
}) {
  const { t, locale } = useLanguage();
  const undo = useAdditionUndo(listId);
  const creation = useQuickAdd(listId, (item) => (item ? undo.added([item]) : undo.dismiss()));
  const smartAdd = useSmartAdding(listId, tagId, undo.added);
  const newId = useNewId();
  const [typedBeforeDictating, setTypedBeforeDictating] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useShortcut("n", () => field.current?.focus());
  const aiFeatures = useAiFeatures();
  const consent = useAiConsent();
  const [smartChosen, setSmart] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const smart = aiFeatures && smartChosen;
  const defaultValues: { name: string; kind: ItemKind } = { name: "", kind: "simple" };
  const form = useForm({
    defaultValues,
    onSubmit: ({ value }) => (smart ? addSmartly(value.name) : add(value)),
  });
  const name = useSelector(form.store, (state) => state.values.name);
  const setName = (next: string) => form.setFieldValue("name", next);
  const dictation = useDictationField({
    text: name,
    onText: setName,
    onStart: (typed) => {
      setTypedBeforeDictating(typed);
      smartAdd.reset();
      field.current?.focus();
    },
    disabled: smartAdd.isPending,
  });

  function add(value: typeof defaultValues) {
    const parsed = createItemSchema.safeParse({
      id: newId(),
      name: value.name,
      tagId,
      ...(listKind === "multi" ? { kind: value.kind } : {}),
    });
    if (!parsed.success) return;
    dictation.cancel();
    dictation.dismiss();
    setName("");
    creation.mutate({ listId, item: parsed.data });
  }

  function addSmartly(note: string) {
    const parsed = smartAddSchema.safeParse({ note });
    setTooLong(!parsed.success && parsed.error.issues.some((issue) => issue.code === "too_big"));
    if (!parsed.success) return;
    dictation.cancel();
    void consent.afterConsent(() => smartAdd.send(parsed.data.note, () => setName("")));
  }

  const problem = tooLong
    ? t("smartAdd.tooLong", { number: numbers(locale)(limits.smartAddNoteLength) })
    : smartAdd.isError
      ? aiFailure(t, locale, smartAdd.error)
      : dictation.problem;

  const quiet = "text-muted-foreground hover:text-foreground";
  const empty = name.trim() === "";
  const controlCount = 1 + (dictation.supported ? 1 : 0) + (aiFeatures ? 1 : 0);
  const controls = controlCount === 3 ? "pr-26" : controlCount === 2 ? "pr-18" : "pr-10";

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!smartAdd.isPending) void form.handleSubmit();
        }}
        className="grid gap-2 px-4 pt-3 pb-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          {listKind === "multi" ? (
            <form.Field name="kind">
              {(choice) => (
                <MenuSelect
                  label={t("list.itemKind")}
                  value={choice.state.value}
                  options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
                  onValueChange={choice.handleChange}
                />
              )}
            </form.Field>
          ) : null}
          <div className="relative min-w-56 flex-1">
            <form.Field name="name">
              {(typed) => (
                <Input
                  ref={field}
                  aria-keyshortcuts="N Shift+Enter"
                  className={`h-10 rounded-md border-transparent bg-muted/60 pl-3 shadow-none focus-visible:border-ring focus-visible:bg-background dark:bg-muted/40 ${controls}`}
                  name={typed.name}
                  value={typed.state.value}
                  readOnly={smartAdd.isPending}
                  onChange={(event) => {
                    typed.handleChange(event.currentTarget.value);
                    setTooLong(false);
                    dictation.dismiss();
                    if (smartAdd.isError) smartAdd.reset();
                  }}
                  onBlur={typed.handleBlur}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && event.shiftKey) {
                      event.preventDefault();
                      dictation.cancel();
                      onDetails(name.trim(), () => setName(""));
                      return;
                    }
                    if (event.key !== "Escape" || !dictation.listening) return;
                    event.preventDefault();
                    dictation.cancel();
                    setName(typedBeforeDictating);
                  }}
                  placeholder={dictation.placeholder(
                    t(smart ? "smartAdd.placeholder" : "try.addPlaceholder"),
                  )}
                  aria-label={t("try.newItem")}
                  title={t("list.addHint")}
                  autoComplete="off"
                />
              )}
            </form.Field>
            <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
              {dictation.mic}
              {aiFeatures ? (
                <IconButton
                  aria-pressed={smart}
                  className={
                    smart
                      ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/40 dark:text-primary-foreground dark:hover:bg-primary/50 dark:hover:text-primary-foreground"
                      : quiet
                  }
                  disabled={smartAdd.isPending}
                  label={t("smartAdd.action")}
                  tooltip={t("smartAdd.hint")}
                  onClick={() => {
                    setSmart(!smart);
                    smartAdd.reset();
                    field.current?.focus();
                  }}
                >
                  <SparklesIcon aria-hidden="true" />
                </IconButton>
              ) : null}
              <IconButton
                type="submit"
                className={empty ? quiet : "text-foreground"}
                loading={smartAdd.isPending}
                label={t("try.add")}
                tooltip={t("list.addShortcut")}
              >
                <PlusIcon aria-hidden="true" />
              </IconButton>
            </div>
          </div>
        </div>
        <SmartAddNotice problem={problem} result={smartAdd.data} />
      </form>
      <FailedAddition creation={creation} />
      {undo.toast}
      {consent.dialog}
    </>
  );
}

function useSmartAdding(
  listId: string,
  tagId: string | undefined,
  onAdded: (items: readonly Item[]) => void,
) {
  const smartAdd = useSmartAddItems();
  const tagging = useBulkItems();

  function tag(items: readonly Item[], tagId: string) {
    const change = { action: "tag", itemIds: items.map((item) => item.id), tagId } as const;
    tagging.mutate(
      { listId, change },
      {
        onSuccess: (detail) =>
          onAdded(
            items.map((created) => {
              if (created.tagId === tagId) return created;
              const tagged = detail.items.find((item) => item.id === created.id);
              return {
                ...created,
                version: created.version + 1,
                updatedAt: tagged?.updatedAt ?? created.updatedAt,
              };
            }),
          ),
      },
    );
  }

  function send(note: string, onSent: () => void) {
    smartAdd.mutate(
      { listId, note },
      {
        onSuccess: ({ items }) => {
          onSent();
          if (items.length === 0) return;
          if (tagId === undefined) onAdded(items);
          else tag(items, tagId);
        },
      },
    );
  }

  return { ...smartAdd, send };
}

function SmartAddNotice({
  problem,
  result,
}: {
  problem: string | undefined;
  result: ReturnType<typeof useSmartAddItems>["data"];
}) {
  const { t, locale } = useLanguage();
  if (problem !== undefined) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {problem}
      </p>
    );
  }
  if (!result?.fallback && !result?.cut) return null;
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {result.fallback
        ? t("smartAdd.asOneItem")
        : t("smartAdd.cut", { number: numbers(locale)(limits.smartAddItems) })}
    </p>
  );
}

function FailedAddition({ creation }: { creation: ReturnType<typeof useQuickAdd> }) {
  const { t } = useLanguage();
  const { failed } = creation;
  if (!failed) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 pb-2 text-sm">
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate">{failed.variables.item.name}</p>
        <p role="alert" className="text-destructive">
          {t(saveFailure(failed.error))}
        </p>
      </div>
      <Button size="sm" onClick={creation.retry}>
        {t("app.retry")}
      </Button>
      <Button size="sm" variant="ghost" onClick={creation.dismiss}>
        {t("app.close")}
      </Button>
    </div>
  );
}
