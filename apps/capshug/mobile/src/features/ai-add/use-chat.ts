import { useDraftMedicines, useNewId } from "@capshug/client";
import type { CreatedVia, Medicine, MedicineDrafts, MedicineMessage } from "@capshug/contracts";
import type { AiPermission } from "@quintal/ai/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useClock, useLanguage, useToday } from "../../ui/index.ts";
import { catalogRegion } from "../medicine-form/catalog-region.ts";
import type { NewMedicineDraft } from "../medicine-form/draft.ts";
import { nextDoseText } from "../today/wording.ts";
import { applyReading, nextQuestion, soFarOf, type ChatMedicine, type Reading } from "./chat.ts";
import { questionText } from "./chat-wording.ts";
import { reviewedInput } from "./drafts.ts";
import { useAddMedicineFlow } from "./flow.tsx";
import { readingProblem, type ReadingProblem } from "./problems.ts";
import { useSaveMedicines } from "./save.ts";

export type ChatEntry =
  | { readonly from: "person"; readonly text: string }
  | { readonly from: "app"; readonly text: string; readonly checks?: true }
  | { readonly from: "added"; readonly medicine: Medicine };

interface Chat {
  readonly entries: readonly ChatEntry[];
  readonly medicines: readonly ChatMedicine[];
  readonly asking?: string;
  readonly limited: boolean;
}

interface Sent {
  readonly message: MedicineMessage;
  readonly via: CreatedVia;
  readonly permission: AiPermission;
}

interface Unread extends Sent {
  readonly problem: ReadingProblem;
}

const says = (...texts: readonly string[]) => texts.map((text) => ({ from: "app", text }) as const);

function useNextMessage() {
  const { t, locale } = useLanguage();
  return function withNextMessage(chat: Chat): Chat {
    const entries = chat.entries.at(-1)?.from === "app" ? withoutCheck(chat.entries) : chat.entries;
    const question = nextQuestion(chat.medicines);
    const asked = chat.medicines.find(({ key }) => key === question?.key);
    if (question !== undefined && asked !== undefined) {
      const named = question.key !== chat.asking;
      const text = questionText(t, locale, question.about, asked, named);
      return { ...chat, asking: question.key, entries: [...entries, ...says(text)] };
    }
    const medicines = chat.medicines.map((medicine) => ({ ...medicine, stockAsked: true }));
    if (medicines.length === 0) return { ...chat, asking: undefined };
    const text =
      medicines.length === 1
        ? t("medicineChat.check")
        : t("medicineChat.checkMany", { number: medicines.length });
    return {
      ...chat,
      medicines,
      asking: undefined,
      entries: [...entries, { from: "app", text, checks: true }],
    };
  };
}

function withoutCheck(entries: readonly ChatEntry[]) {
  const last = entries.at(-1);
  return last?.from === "app" && last.checks ? entries.slice(0, -1) : entries;
}

export function useChat() {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const today = useToday();
  const router = useRouter();
  const newId = useNewId();
  const draftMedicines = useDraftMedicines(catalogRegion());
  const saving = useSaveMedicines();
  const { setEditing } = useAddMedicineFlow();
  const withNextMessage = useNextMessage();
  const [chat, setChat] = useState<Chat>({ entries: [], medicines: [], limited: false });
  const [unread, setUnread] = useState<Unread | null>(null);
  const { medicines } = chat;
  const question = nextQuestion(medicines);
  const reading: Reading = { newId, today, locale };

  function repliesTo(answered: MedicineDrafts, before: Chat, after: Chat, changed: boolean) {
    if (answered.healthQuestion) return [t("medicineChat.health"), t("medicineChat.healthHere")];
    if (after.medicines.length === 0 && before.medicines.length > 0) {
      return [t("medicineChat.removed"), t("medicineChat.more")];
    }
    if (changed) return [];
    return [
      before.medicines.length === 0
        ? t("medicineChat.nothingFound")
        : t("medicineChat.notUnderstood"),
    ];
  }

  function read({ message, via, permission }: Sent) {
    setUnread(null);
    draftMedicines.mutate(
      { ...message, permission },
      {
        onSuccess: (answered) =>
          setChat((before) => {
            const applied = applyReading(
              before.medicines,
              message.soFar ?? [],
              answered,
              via,
              reading,
            );
            const after = { ...before, medicines: applied.medicines };
            const replies = says(...repliesTo(answered, before, after, applied.changed));
            return withNextMessage({ ...after, entries: [...before.entries, ...replies] });
          }),
        onError: (error) => {
          const problem = readingProblem(t, locale, error);
          if (problem.kind !== "limit") return setUnread({ message, via, permission, problem });
          const { date } = problem;
          setChat((before) => ({
            ...before,
            limited: true,
            entries: [
              ...before.entries,
              ...says(t("medicineChat.limitReached", { date }), t("medicineChat.limitHere")),
            ],
          }));
        },
      },
    );
  }

  function send(text: string, via: CreatedVia, permission: AiPermission) {
    setChat((before) => ({
      ...before,
      entries: [...withoutCheck(before.entries), { from: "person", text }],
    }));
    saving.clearProblem();
    const asked = question && { medicine: question.number, about: question.about };
    const message =
      medicines.length === 0
        ? { text }
        : { text, soFar: medicines.map(({ draft }) => soFarOf(draft, today)), asked };
    read({ message, via, permission });
  }

  function answer(text: string, change: (medicine: ChatMedicine) => ChatMedicine) {
    setUnread(null);
    setChat((before) => {
      const asked = nextQuestion(before.medicines);
      return withNextMessage({
        ...before,
        entries: [...before.entries, { from: "person", text }],
        medicines: before.medicines.map((medicine) =>
          medicine.key === asked?.key ? change(medicine) : medicine,
        ),
      });
    });
  }

  function remove(key: string) {
    setUnread(null);
    saving.clearProblem();
    setChat((before) => {
      const left = before.medicines.filter((medicine) => medicine.key !== key);
      return withNextMessage({ ...before, medicines: left });
    });
  }

  function edit({ key, draft }: ChatMedicine, marked = false) {
    saving.clearProblem();
    const onDone = (edited: NewMedicineDraft) => {
      setUnread(null);
      setChat((before) =>
        withNextMessage({
          ...before,
          medicines: before.medicines.map((medicine) =>
            medicine.key === key ? { ...medicine, draft: edited, formKnown: true } : medicine,
          ),
        }),
      );
    };
    setEditing({ draft, marked, onDone });
    router.navigate("/medicines/add/edit");
  }

  function savedText(saved: readonly Medicine[]) {
    const [only, ...others] = saved;
    if (only === undefined) return [];
    if (others.length > 0) return [t("medicineChat.inListMany", { number: saved.length })];
    const { name, nextDoseAt } = only;
    if (nextDoseAt === null) return [t("medicineChat.inList", { name })];
    const next = nextDoseText(t, locale, clock, today, nextDoseAt, undefined);
    return [t("medicineChat.inListNext", { name, next })];
  }

  async function confirm() {
    const checked = medicines.map((medicine) => ({
      medicine,
      input: reviewedInput(medicine, today),
    }));
    const unfinished = checked.find(({ input }) => !input.ok);
    if (unfinished) return edit(unfinished.medicine, true);
    const saved = await saving.save(
      checked.flatMap(({ medicine: { key, via }, input }) =>
        input.ok ? [{ key, input: { ...input.input, createdVia: via } }] : [],
      ),
    );
    if (saved.length === 0) return;
    setChat((before) => {
      const left = before.medicines.filter(({ key }) => !saved.some((one) => one.key === key));
      const added = saved.map(({ medicine }) => medicine);
      const done = left.length === 0 ? [t("medicineChat.more")] : [];
      return withNextMessage({
        ...before,
        medicines: left,
        entries: [
          ...withoutCheck(before.entries),
          ...added.map((medicine) => ({ from: "added", medicine }) as const),
          ...says(...savedText(added), ...done),
        ],
      });
    });
  }

  return {
    entries: chat.entries,
    medicines,
    question,
    asked: medicines.find(({ key }) => key === question?.key),
    limited: chat.limited,
    problem: unread?.problem,
    reading: draftMedicines.isPending,
    saving: saving.saving !== undefined,
    saveProblem: saving.problem,
    send,
    answer,
    retry: () => unread && read(unread),
    remove,
    edit,
    confirm,
  };
}
