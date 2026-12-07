import { useBulkItems, useCreateItem, useNewId, useSmartAddItems } from "@tastik/client";
import {
  createItemSchema,
  itemKinds,
  limits,
  smartAddSchema,
  type ItemKind,
  type ListKind,
} from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useForm, useStore } from "@tanstack/react-form";
import { useRef, useState } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { LoaderCircleIcon, MicIcon, PlusIcon, SparklesIcon, SquareIcon } from "../../ui/icons.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { IconButton } from "@quintal/ui/web";
import { Input } from "@quintal/ui/shadcn/input";
import { useAiConsent, useAiFeatures } from "../ai/consent.tsx";
import { aiFailure } from "../saving.ts";

export function AddItemForm({
  listId,
  listKind,
  tagId,
  onDetails,
}: {
  listId: string;
  listKind: ListKind;
  tagId: string | undefined;
  onDetails: (name: string) => void;
}) {
  const { t, locale } = useLanguage();
  const { speech } = useIntegrations();
  const creation = useCreateItem();
  const smartAdd = useSmartAddItems();
  const tagging = useBulkItems();
  const dictation = useDictation(speech, locale);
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
  const name = useStore(form.store, (state) => state.values.name);
  const setName = (next: string) => form.setFieldValue("name", next);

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
    void consent.afterConsent(() => sendToSmartAdd(parsed.data.note));
  }

  function sendToSmartAdd(note: string) {
    smartAdd.mutate(
      { listId, note },
      {
        onSuccess: ({ items }) => {
          setName("");
          if (tagId === undefined || items.length === 0) return;
          tagging.mutate({
            listId,
            change: { action: "tag", itemIds: items.map((item) => item.id), tagId },
          });
        },
      },
    );
  }

  function dictate() {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    const typed = name.trim();
    setTypedBeforeDictating(typed);
    smartAdd.reset();
    dictation.start((heard) => setName(typed === "" ? heard : `${typed} ${heard}`));
    field.current?.focus();
  }

  const problem = tooLong
    ? t("smartAdd.tooLong", { number: numbers(locale)(limits.smartAddNoteLength) })
    : smartAdd.isError
      ? aiFailure(t, locale, smartAdd.error)
      : dictation.problem
        ? t(`dictation.error.${dictation.problem}`)
        : undefined;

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
                      onDetails(name.trim());
                      setName("");
                      return;
                    }
                    if (event.key !== "Escape" || !dictation.listening) return;
                    event.preventDefault();
                    dictation.cancel();
                    setName(typedBeforeDictating);
                  }}
                  placeholder={t(
                    dictation.listening
                      ? "dictation.listening"
                      : smart
                        ? "smartAdd.placeholder"
                        : "try.addPlaceholder",
                  )}
                  aria-label={t("try.newItem")}
                  title={t("list.addHint")}
                  autoComplete="off"
                />
              )}
            </form.Field>
            <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
              {dictation.supported ? (
                <IconButton
                  variant={dictation.listening ? "default" : "ghost"}
                  className={dictation.listening ? undefined : quiet}
                  label={t(dictation.listening ? "dictation.stop" : "dictation.start")}
                  disabled={smartAdd.isPending}
                  onClick={dictate}
                >
                  {dictation.listening ? (
                    <SquareIcon aria-hidden="true" className="fill-current" />
                  ) : (
                    <MicIcon aria-hidden="true" />
                  )}
                </IconButton>
              ) : null}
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
                disabled={smartAdd.isPending}
                aria-busy={smartAdd.isPending || undefined}
                label={t("try.add")}
                tooltip={t("list.addShortcut")}
              >
                {smartAdd.isPending ? (
                  <LoaderCircleIcon aria-hidden="true" className="animate-spin" />
                ) : (
                  <PlusIcon aria-hidden="true" />
                )}
              </IconButton>
            </div>
          </div>
        </div>
        {problem !== undefined ? (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        ) : smartAdd.data?.cut ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("smartAdd.cut", { number: numbers(locale)(limits.smartAddItems) })}
          </p>
        ) : null}
      </form>
      {consent.dialog}
    </>
  );
}
