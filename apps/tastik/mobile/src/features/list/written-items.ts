import { useAiChoice } from "@quintal/ai/client";
import { typedItems, typedText, useNewId, usePreviewItems, worthOrganizing } from "@tastik/client";
import { limits, noteAsItem, smartAddSchema, type ListKind, type NewItem } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../ui/index.ts";
import { useAccountAiChoice, useAiConsent } from "../ai/consent.ts";
import { aiProblemMessage, validName } from "../lists/problems.ts";

export interface Draft {
  readonly text: string;
  readonly asOne: boolean;
  readonly organized: readonly NewItem[];
  readonly ownWords?: string;
}

const emptyDraft: Draft = { text: "", asOne: false, organized: [] };

export function useWrittenItems({
  listId,
  listKind,
  tagId,
  hasTags,
  onOrganizing,
}: {
  listId: string;
  listKind: ListKind;
  tagId?: string;
  hasTags: boolean;
  onOrganizing: () => void;
}) {
  const { t, locale } = useLanguage();
  const number = numbers(locale);
  const [draft, setDraft] = useState(emptyDraft);
  const [problem, setProblem] = useState<string>();
  const [note, setNote] = useState<string>();
  const organizer = usePreviewItems(listId);
  const ai = useAiChoice(useAccountAiChoice());
  const afterConsent = useAiConsent();
  const newId = useNewId();
  const items = itemsIn(draft);

  function itemsIn({ text, asOne, organized }: Draft) {
    if (text.trim() === "") return [];
    return asOne ? [noteAsItem(listKind, text)] : typedItems(text, listKind, organized);
  }

  function textOf(written: readonly NewItem[]) {
    return typedText(written, listKind, locale === "pt-BR" ? "," : ".");
  }

  function canOrganize(written: Draft) {
    if (!ai?.enabled || written.asOne || written.ownWords !== undefined) return false;
    const found = itemsIn(written);
    const couldBeTagged = hasTags && tagId === undefined && found.length > 1;
    return couldBeTagged || worthOrganizing(found, listKind);
  }

  function clearNotes() {
    setProblem(undefined);
    setNote(undefined);
    organizer.reset();
  }

  function organize(text: string) {
    const parsed = smartAddSchema.safeParse({ note: text });
    if (!parsed.success) {
      setProblem(t("smartAdd.tooLong", { number: number(limits.smartAddNoteLength) }));
      return;
    }
    onOrganizing();
    clearNotes();
    void afterConsent((permission) =>
      organizer.mutate(
        { ...parsed.data, permission },
        {
          onSuccess: ({ items: organized, fallback, cut }) => {
            if (fallback) return setNote(t("capture.notOrganized"));
            if (cut) setNote(t("capture.cut", { number: number(limits.smartAddItems) }));
            setDraft((current) =>
              current.text === text
                ? { text: textOf(organized), asOne: false, organized, ownWords: text }
                : current,
            );
          },
        },
      ),
    );
  }

  return {
    text: draft.text,
    asOne: draft.asOne,
    organized: draft.ownWords !== undefined,
    items,
    worthOrganizing: canOrganize(draft),
    organizing: organizer.isPending,
    problem:
      problem ?? (organizer.isError ? aiProblemMessage(t, locale, organizer.error) : undefined),
    note,
    clearNotes,
    write: (text: string) =>
      setDraft((current) => ({ ...(text.trim() === "" ? emptyDraft : current), text })),
    keepAsOne: () => setDraft((current) => ({ ...current, asOne: true })),
    organize: () => organize(draft.text),
    organizeHeard: (text: string) => {
      if (ai?.consented && canOrganize({ ...emptyDraft, text })) organize(text);
    },
    backToOwnWords: () => {
      clearNotes();
      setDraft((current) => ({ ...emptyDraft, text: current.ownWords ?? current.text }));
    },
    putBack: (undone: Draft) => setDraft((current) => (current.text === "" ? undone : current)),
    take() {
      if (organizer.isPending || items.length === 0) return undefined;
      const batch = items.slice(0, limits.smartAddItems).map((item) => ({
        ...item,
        id: newId(),
        name: validName(item.name) ?? "",
        tagId: tagId ?? item.tagId,
      }));
      if (batch.some((item) => item.name === "")) {
        setProblem(t("lists.invalidName"));
        return undefined;
      }
      clearNotes();
      const rest = items.slice(limits.smartAddItems);
      setDraft(rest.length === 0 ? emptyDraft : { ...draft, text: textOf(rest) });
      return { batch, draft, lastId: batch.at(-1)!.id };
    },
  };
}
