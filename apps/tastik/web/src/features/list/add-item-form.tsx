import { useBulkItems, useCreateItem, useNewId, useSmartAddItems } from "@tastik/client";
import {
  createItemSchema,
  itemKinds,
  smartAddSchema,
  type ItemKind,
  type ListKind,
} from "@tastik/contracts";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useRef, useState, type FormEvent } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { LoaderCircleIcon, MicIcon, PlusIcon, SparklesIcon, SquareIcon } from "../../ui/icons.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Button } from "@quintal/ui/shadcn/button";
import { Input } from "@quintal/ui/shadcn/input";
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
  onDetails: (name: string) => void;
}) {
  const { t, locale } = useLanguage();
  const { speech } = useIntegrations();
  const creation = useCreateItem();
  const smartAdd = useSmartAddItems();
  const tagging = useBulkItems();
  const dictation = useDictation(speech, locale);
  const newId = useNewId();
  const [name, setName] = useState("");
  const [typedBeforeDictating, setTypedBeforeDictating] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useShortcut("n", () => field.current?.focus());
  const [kind, setKind] = useState<ItemKind>("simple");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (smartAdd.isPending) return;
    const parsed = createItemSchema.safeParse({
      id: newId(),
      name,
      tagId,
      ...(listKind === "multi" ? { kind } : {}),
    });
    if (!parsed.success) return;
    dictation.cancel();
    dictation.dismiss();
    setName("");
    creation.mutate({ listId, item: parsed.data });
  }

  function addSmartly() {
    const parsed = smartAddSchema.safeParse({ note: name });
    if (!parsed.success || smartAdd.isPending) return;
    dictation.cancel();
    smartAdd.mutate(
      { listId, note: parsed.data.note },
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

  function rename(next: string) {
    setName(next);
    dictation.dismiss();
    if (smartAdd.isError) smartAdd.reset();
  }

  const problem = smartAdd.isError
    ? aiFailure(t, locale, smartAdd.error)
    : creation.isError
      ? t(saveFailure(creation.error))
      : tagging.isError
        ? t(saveFailure(tagging.error))
        : dictation.problem
          ? t(`dictation.error.${dictation.problem}`)
          : undefined;

  const quiet = "text-muted-foreground hover:text-foreground";

  return (
    <form noValidate onSubmit={submit} className="grid gap-2 px-4 pt-3 pb-2">
      <div className="flex items-center gap-2">
        {listKind === "multi" ? (
          <MenuSelect
            label={t("list.itemKind")}
            value={kind}
            options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
            onValueChange={setKind}
          />
        ) : null}
        <div className="relative min-w-0 flex-1">
          <PlusIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={field}
            aria-keyshortcuts="N Shift+Enter"
            className="h-10 rounded-md border-transparent bg-muted/60 pr-20 pl-9 shadow-none focus-visible:border-ring focus-visible:bg-background dark:bg-muted/40"
            value={name}
            readOnly={smartAdd.isPending}
            onChange={(event) => rename(event.currentTarget.value)}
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
            placeholder={t(dictation.listening ? "dictation.listening" : "try.addPlaceholder")}
            aria-label={t("try.newItem")}
            title={t("list.addHint")}
            autoComplete="off"
          />
          <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
            {dictation.supported ? (
              <Button
                type="button"
                size="icon-sm"
                variant={dictation.listening ? "default" : "ghost"}
                className={dictation.listening ? undefined : quiet}
                aria-label={t(dictation.listening ? "dictation.stop" : "dictation.start")}
                title={t(dictation.listening ? "dictation.stop" : "dictation.start")}
                disabled={smartAdd.isPending}
                onClick={dictate}
              >
                {dictation.listening ? (
                  <SquareIcon aria-hidden="true" className="fill-current" />
                ) : (
                  <MicIcon aria-hidden="true" />
                )}
              </Button>
            ) : null}
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className={quiet}
              disabled={smartAdd.isPending}
              aria-busy={smartAdd.isPending || undefined}
              aria-label={t("smartAdd.action")}
              title={t("smartAdd.hint")}
              onClick={addSmartly}
            >
              {smartAdd.isPending ? (
                <LoaderCircleIcon aria-hidden="true" className="animate-spin" />
              ) : (
                <SparklesIcon aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </div>
      {problem === undefined ? null : (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}
