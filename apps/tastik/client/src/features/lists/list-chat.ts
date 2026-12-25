import type { AiPermission } from "@quintal/ai/client";
import { useMutation } from "@tanstack/react-query";
import type { ListDetail, ListDraft, ListMessage, ListReply } from "@tastik/contracts";
import { useRef, useState } from "react";
import { tastik, useTastikClient } from "../../product.ts";
import { useCreateDraftedList } from "./drafted-list.ts";

export type ListChatTurn =
  | { readonly from: "person"; readonly text: string }
  | ({ readonly from: "app"; readonly id: string } & ListReply);

interface DraftedList {
  readonly id: string;
  readonly list: ListDraft;
}

function lastReply(turns: readonly ListChatTurn[]) {
  return turns.findLast((turn) => turn.from === "app");
}

function draftOf(turns: readonly ListChatTurn[]): DraftedList | undefined {
  const turn = turns.findLast((one) => one.from === "app" && one.list !== null);
  return turn?.from === "app" && turn.list !== null ? { id: turn.id, list: turn.list } : undefined;
}

export function useListChat() {
  const client = useTastikClient();
  const newId = tastik.useNewId();
  const [turns, setTurns] = useState<readonly ListChatTurn[]>([]);
  const reading = useMutation({ mutationFn: (input: ListMessage) => client.chatList(input) });
  const creating = useCreateDraftedList();
  const waiting = useRef(false);
  const draft = draftOf(turns);
  const latest = turns.at(-1);

  function read(input: ListMessage) {
    waiting.current = true;
    reading.mutate(input, {
      onSuccess: (reply) =>
        setTurns((before) => [...before, { from: "app", id: newId(), ...reply }]),
      onSettled: () => {
        waiting.current = false;
      },
    });
  }

  function send(text: string, _permission: AiPermission) {
    const message = text.trim();
    if (message === "" || waiting.current || creating.isPending) return;
    creating.reset();
    setTurns((before) => [...before, { from: "person", text: message }]);
    read({ message, soFar: draft?.list, replied: lastReply(turns)?.reply });
  }

  function create(onCreated: (list: ListDetail) => void) {
    if (!draft || reading.isPending || creating.isPending) return;
    creating.mutate({ id: draft.id, ...draft.list }, { onSuccess: onCreated });
  }

  return {
    turns,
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
