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
import { BusyLabel } from "../../ui/busy-label.tsx";
import { MicIcon, SquareIcon } from "../../ui/icons.ts";
import { RadioChoice } from "../../ui/radio-choice.tsx";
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
  onDetails: () => void;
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

  return (
    <form noValidate onSubmit={submit} className="grid gap-3 pt-1">
      {listKind === "multi" ? (
        <RadioChoice
          label={t("list.itemKind")}
          value={kind}
          options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
          onValueChange={setKind}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        <div className="relative basis-full">
          <Input
            ref={field}
            aria-keyshortcuts="N"
            className={dictation.supported ? "pr-10" : undefined}
            value={name}
            readOnly={smartAdd.isPending}
            onChange={(event) => rename(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !dictation.listening) return;
              event.preventDefault();
              dictation.cancel();
              setName(typedBeforeDictating);
            }}
            placeholder={t(dictation.listening ? "dictation.listening" : "try.addPlaceholder")}
            aria-label={t("try.newItem")}
            autoComplete="off"
          />
          {dictation.supported ? (
            <Button
              type="button"
              size="icon-sm"
              variant={dictation.listening ? "default" : "ghost"}
              className="absolute top-1/2 right-0.5 -translate-y-1/2"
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
        </div>
        <Button type="submit" disabled={smartAdd.isPending}>
          {t("try.add")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={smartAdd.isPending}
          aria-busy={smartAdd.isPending || undefined}
          onClick={addSmartly}
        >
          <BusyLabel busy={smartAdd.isPending}>{t("smartAdd.action")}</BusyLabel>
        </Button>
        <Button type="button" variant="outline" onClick={onDetails}>
          {t("list.addDetails")}
        </Button>
      </div>
      {problem === undefined ? null : (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}
