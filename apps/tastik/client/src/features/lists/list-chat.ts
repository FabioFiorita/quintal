import type { AiPermission } from "@quintal/ai/client";
import { useMutation } from "@tanstack/react-query";
import type { ListDetail, ListDraft, ListMessage, ListReply } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { useRef, useState } from "react";
import { tastik, useTastikClient } from "../../product.ts";
import { useCreateDraftedList } from "./drafted-list.ts";
import { aiReading } from "./keys.ts";

interface AllowedMessage extends ListMessage {
  readonly permission: AiPermission;
}

type Turn =
  | { readonly from: "person"; readonly text: string }
  | ({ readonly from: "app"; readonly id: string } & ListReply);

export type ListChatBubble =
  | { readonly kind: "person" | "reply"; readonly text: string }
  | { readonly kind: "draft"; readonly list: ListDraft }
  | { readonly kind: "earlierDraft"; readonly name: string };

interface DraftedList {
  readonly id: string;
  readonly list: ListDraft;
}

function lastReply(turns: readonly Turn[]) {
  return turns.findLast((turn) => turn.from === "app");
}

function draftOf(turns: readonly Turn[]): DraftedList | undefined {
  const turn = turns.findLast((one) => one.from === "app" && one.list !== null);
  return turn?.from === "app" && turn.list !== null ? { id: turn.id, list: turn.list } : undefined;
}

function bubblesOf(turns: readonly Turn[]): ListChatBubble[] {
  const draft = draftOf(turns);
  return turns.flatMap((turn): ListChatBubble[] => {
    if (turn.from === "person") return [{ kind: "person", text: turn.text }];
    const reply = { kind: "reply", text: turn.reply } as const;
    if (turn.list === null) return [reply];
    return turn.id === draft?.id
      ? [{ kind: "draft", list: turn.list }, reply]
      : [{ kind: "earlierDraft", name: turn.list.name }, reply];
  });
}

export function listChatWords(t: Translate, { draft }: { draft: unknown }) {
  return {
    examples: [
      t("lists.descriptionPlaceholder"),
      t("listChat.example.party"),
      t("listChat.example.costs"),
    ],
    placeholder: t(draft ? "listChat.orChange" : "listChat.write"),
    thinking: draft
      ? { title: t("listChat.changing"), steps: [t("listChat.reading"), t("listChat.together")] }
      : {
          title: t("listChat.making"),
          steps: [t("listChat.items"), t("listChat.look"), t("listChat.together")],
        },
    failed: draft ? "listChat.failed" : "lists.describeFailed",
  } as const;
}

export function useListChat() {
  const client = useTastikClient();
  const newId = tastik.useNewId();
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const reading = useMutation({
    ...aiReading.listChat,
    mutationFn: ({ permission, ...message }: AllowedMessage) =>
      client.chatList(message, permission),
  });
  const creating = useCreateDraftedList();
  const waiting = useRef(false);
  const draft = draftOf(turns);
  const latest = turns.at(-1);

  function read(input: AllowedMessage) {
    waiting.current = true;
    reading.mutate(input, {
      onSuccess: (reply) =>
        setTurns((before) => [...before, { from: "app", id: newId(), ...reply }]),
      onSettled: () => {
        waiting.current = false;
      },
    });
  }

  function send(text: string, permission: AiPermission) {
    const message = text.trim();
    if (message === "" || waiting.current || creating.isPending) return;
    creating.reset();
    setTurns((before) => [...before, { from: "person", text: message }]);
    read({ message, soFar: draft?.list, replied: lastReply(turns)?.reply, permission });
  }

  function create(onCreated: (list: ListDetail) => void) {
    if (!draft || reading.isPending || creating.isPending) return;
    creating.mutate({ id: draft.id, ...draft.list }, { onSuccess: onCreated });
  }

  return {
    bubbles: bubblesOf(turns),
    draft,
    suggestions: latest?.from === "app" ? latest.suggestions : [],
    reading: reading.isPending,
    readingError: reading.error,
    retry: () => {
      if (reading.isError && !waiting.current) read(reading.variables);
    },
    send,
    create,
    creating: creating.isPending || creating.isSuccess,
    creatingError: creating.error,
  };
}
