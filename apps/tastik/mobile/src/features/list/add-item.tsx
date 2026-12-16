import { useBulkItems, useQuickAdd, useNewId, usePreviewItems } from "@tastik/client";
import {
  additionSnapshot,
  itemKinds,
  limits,
  smartAddSchema,
  type Item,
  type ItemKind,
  type ListKind,
} from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRef, useState } from "react";
import { Keyboard, View, type TextInputInstance } from "react-native";
import { useRouter } from "expo-router";
import {
  Button,
  Choice,
  IconButton,
  Text,
  TextField,
  useRenderAgainAt,
  useKeyboardOpen,
  useLanguage,
} from "../../ui/index.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.ts";
import { useDictationField } from "../dictation/field.tsx";
import { aiProblemMessage, changeProblem, parseAmount, validName } from "../lists/problems.ts";

import { ReviewItems, type Review } from "./review-items.tsx";
const emptyDraft = { name: "", amount: "" };
type Batch = { items: Item[]; text: string };
export function AddItem({
  listId,
  listKind,
  tagId,
  onAdded,
}: {
  listId: string;
  listKind: ListKind;
  tagId?: string;
  onAdded: (itemId: string) => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const input = useRef<TextInputInstance>(null);
  const keyboardOpen = useKeyboardOpen();
  const [draft, setDraft] = useState(emptyDraft);
  const { name, amount } = draft;
  const [review, setReview] = useState<Review & { draft: typeof draft }>();
  const { last, remember } = useToast();
  const createItem = useQuickAdd(listId, (item) =>
    remember(item ? { items: [item], text: item.name } : undefined),
  );
  const smartAdd = usePreviewItems(listId);
  const remove = useBulkItems();
  const aiFeatures = useAiFeatures();
  const afterConsent = useAiConsent();

  const newId = useNewId();
  function setName(name: string) {
    setDraft((current) => ({ ...current, name }));
  }
  const [kind, setKind] = useState<ItemKind>("simple");
  const [problem, setProblem] = useState<string>();
  const itemKind: ItemKind = listKind === "multi" ? kind : listKind;
  const dictation = useDictationField({
    text: name,
    onText: setName,
    onStart: () => {
      setProblem(undefined);
      smartAdd.reset();
    },
    disabled: smartAdd.isPending,
  });

  const multi = /[,;\n]|\s+(and|e)\s+/i.test(name) || name.length > 16;
  function done() {
    dictation.cancel();
    input.current?.blur();
    Keyboard.dismiss();
  }
  function rename(next: string) {
    setProblem(undefined);
    setName(next);
    dictation.dismiss();
    if (smartAdd.isError) smartAdd.reset();
  }

  function add() {
    if (smartAdd.isPending) return;
    const valid = validName(name);
    if (!valid) {
      setProblem(name.trim() ? t("lists.invalidName") : undefined);
      return;
    }
    const value = itemKind === "calculator" ? parseAmount(amount || "0") : undefined;
    if (itemKind === "calculator" && value === undefined) {
      setProblem(t("error.invalidNumber"));
      return;
    }
    dictation.cancel();
    dictation.dismiss();
    setProblem(undefined);
    setDraft(emptyDraft);
    const id = newId();
    createItem.mutate({
      listId,
      item: {
        id,
        name: valid,
        kind: itemKind,
        ...(tagId === undefined ? {} : { tagId }),
        ...(value === undefined ? {} : { amount: value }),
      },
    });
    onAdded(id);
  }

  const manualPrice = itemKind === "calculator" && !!amount.trim();
  function addSmartly() {
    if (manualPrice) return;
    const parsed = smartAddSchema.safeParse({ note: name });
    if (!parsed.success) {
      if (parsed.error.issues.some((issue) => issue.code === "too_big")) {
        setProblem(t("smartAdd.tooLong", { number: numbers(locale)(limits.smartAddNoteLength) }));
      }
      return;
    }
    done();
    setProblem(undefined);
    void afterConsent(() => sendToSmartAdd(parsed.data.note));
  }

  function sendToSmartAdd(note: string) {
    smartAdd.mutate(note, {
      onSuccess: ({ items, cut }) => {
        setReview({
          draft,
          note,
          cut,
          items: items.map((item) => ({ ...item, id: newId(), tagId: tagId ?? item.tagId })),
        });
      },
    });
  }
  function consumeReviewedDraft() {
    setDraft((current) => (current === review?.draft ? emptyDraft : current));
  }
  function saved(items: Item[], text: string, confirmed: boolean) {
    remember(confirmed ? { items, text } : undefined);
    consumeReviewedDraft();
    setReview(undefined);
    onAdded(items.at(-1)!.id);
  }
  function undo(batch: Batch, complete?: () => void) {
    if (remove.isPending) return;
    if (!complete) remember(undefined);
    const expected = batch.items.map(additionSnapshot);
    remove.mutate(
      { listId, change: { action: "undoAdd", expected } },
      {
        onSuccess: () => {
          setDraft((current) =>
            current.name || current.amount ? current : { name: batch.text, amount: "" },
          );
          if (complete) complete();
        },
      },
    );
  }
  function openDetails() {
    dictation.cancel();
    router.navigate({
      pathname: "/lists/[listId]/new-item",
      params: {
        listId,
        name,
        ...(manualPrice ? { amount } : {}),
        ...(tagId === undefined ? {} : { tagId }),
      },
    });
    setDraft(emptyDraft);
  }

  const note = problem
    ? problem
    : smartAdd.isError
      ? aiProblemMessage(t, locale, smartAdd.error)
      : dictation.problem;

  return (
    <View className="gap-2.5">
      {createItem.failed ? (
        <View className="gap-1">
          <Text lines={1}>{createItem.failed.variables.item.name}</Text>
          <Text variant="error">{changeProblem(t, createItem.failed.error)}</Text>
          <View className="flex-row gap-2">
            <Button size="compact" label={t("app.retry")} onPress={createItem.retry} />
            <Button
              kind="secondary"
              size="compact"
              label={t("app.close")}
              onPress={createItem.dismiss}
            />
          </View>
        </View>
      ) : null}
      {listKind === "multi" ? (
        <Choice
          label={t("list.itemKind")}
          fill
          value={kind}
          onChange={setKind}
          options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
        />
      ) : null}
      {itemKind === "calculator" ? (
        <TextField
          label={t("list.amountField")}
          hideLabel
          value={amount}
          onChange={(value) => {
            setDraft((current) => ({ ...current, amount: value }));
            smartAdd.reset();
          }}
          placeholder={t("list.amountField")}
          keyboard="decimal"
          onSubmit={name.trim() ? add : undefined}
        />
      ) : null}
      {review ? (
        <ReviewItems
          listId={listId}
          review={review}
          onCancel={() => setReview(undefined)}
          onPause={consumeReviewedDraft}
          onSaved={(items, confirmed) => saved(items, review.note, confirmed)}
          undo={(items, complete) => undo({ items, text: review.note }, complete)}
        />
      ) : null}
      <UndoToast last={last} busy={remove.isPending} undo={() => last && undo(last)} />
      <View
        className={
          multi ? "rounded-2xl border border-input bg-input/30 pb-2" : "flex-row items-center gap-1"
        }
      >
        <View className={multi ? "w-full" : "flex-1"}>
          <TextField
            ref={input}
            label={t("try.addPlaceholder")}
            hideLabel
            value={name}
            onChange={rename}
            lines={multi ? "note" : "composer"}
            placeholder={dictation.placeholder(t("try.addPlaceholder"))}
            onSubmit={name.trim() ? add : undefined}
            trailing={multi || !keyboardOpen ? undefined : <Done done={done} />}
          />
        </View>
        <Actions
          multi={multi}
          mic={dictation.mic}
          keyboardOpen={keyboardOpen}
          hasText={!!name.trim()}
          canOrganize={aiFeatures && !review && !manualPrice}
          busy={smartAdd.isPending}
          add={add}
          done={done}
          organize={addSmartly}
          details={openDetails}
        />
      </View>
      {note ? <Text variant="error">{note}</Text> : null}
    </View>
  );
}

function Actions({
  multi,
  mic,
  keyboardOpen,
  hasText,
  canOrganize,
  busy,
  add,
  done,
  details,
  organize,
}: {
  multi: boolean;
  mic: React.ReactNode;
  keyboardOpen: boolean;
  hasText: boolean;
  canOrganize: boolean;
  busy: boolean;
  add: () => void;
  done: () => void;
  details: () => void;
  organize: () => void;
}) {
  const { t } = useLanguage();
  return (
    <View className={multi ? "flex-row items-center gap-1 px-2" : "flex-row items-center gap-1"}>
      {mic}
      <IconButton
        icon="details"
        tone={multi ? "quiet" : undefined}
        label={t("editItem.newTitle")}
        disabled={busy}
        onPress={details}
      />
      {multi && keyboardOpen ? <Done done={done} /> : null}
      {multi ? <View className="flex-1" /> : null}
      {hasText && canOrganize ? (
        multi ? (
          <Button kind="quiet" label={t("capture.organize")} onPress={organize} disabled={busy} />
        ) : (
          <IconButton
            icon="smartAdd"
            tone="quiet"
            label={t("capture.organize")}
            onPress={organize}
            disabled={busy}
          />
        )
      ) : null}
      <IconButton
        icon="submit"
        size={multi ? "inset" : "field"}
        loading={busy}
        label={t(multi ? "capture.literal" : "try.add")}
        kind="primary"
        disabled={!hasText || busy}
        onPress={add}
      />
    </View>
  );
}
function useToast() {
  const [toast, setToast] = useState<{ batch: Batch; until: number }>();
  useRenderAgainAt(toast?.until ?? null);
  const last = toast && toast.until > Date.now() ? toast.batch : undefined;
  function remember(batch: Batch | undefined) {
    setToast(batch && { batch, until: Date.now() + 7000 });
  }
  return { last, remember };
}
function Done({ done }: { done: () => void }) {
  const { t } = useLanguage();
  return <IconButton icon="close" label={t("capture.done")} tone="quiet" onPress={done} />;
}
function UndoToast({
  last,
  busy,
  undo,
}: {
  last: Batch | undefined;
  busy: boolean;
  undo: () => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <>
      {last ? (
        <View
          accessibilityLiveRegion="polite"
          className="flex-row self-center items-center gap-3 rounded-full border border-border bg-card pl-4 pr-1 py-1"
        >
          <Text variant="quiet">
            {last.items.length === 1
              ? t("list.itemAdded")
              : t("list.itemsAdded", { number: numbers(locale)(last.items.length) })}
          </Text>
          <Button
            size="compact"
            kind="secondary"
            label={t("list.undoAdd")}
            disabled={busy}
            onPress={undo}
          />
        </View>
      ) : null}
    </>
  );
}
