import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { firstAnswerPending } from "@quintal/ui/queries";
import { recordCheckOnce, type ImportOnDevice } from "../client/device.ts";
import type { ImportEvent } from "../contracts/events.ts";
import {
  importOffer,
  type FoundOldData,
  type ImportAnswer,
  type OldDataChecked,
} from "../client/offer.ts";
import type { ImportReceipt, OldApp } from "./old-app.ts";

export const importQueryKey = ["quintal", "import"] as const;
const foundKey = [...importQueryKey, "found"] as const;
const answerKey = (accountId: string | undefined) =>
  [...importQueryKey, "answer", accountId ?? null] as const;

function useOldData<Payload, Summary>(
  accountId: string | undefined,
  device: ImportOnDevice,
  find: () => Promise<FoundOldData<Payload, Summary>>,
) {
  const signedIn = accountId !== undefined;
  const answer = useQuery({
    queryKey: answerKey(accountId),
    queryFn: () => device.answer(accountId ?? ""),
    enabled: signedIn,
    networkMode: "always",
    staleTime: Infinity,
  });
  const seen = answer.data === "seen";
  const wanted = !signedIn || (answer.data !== undefined && !seen);
  const found = useQuery({
    queryKey: foundKey,
    queryFn: find,
    enabled: wanted,
    networkMode: "always",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
  return {
    answer: answer.data,
    seen,
    found,
    kind: seen || found.isError ? "none" : found.data?.kind,
    looking: (signedIn && answer.isPending) || (wanted && found.isPending),
  };
}

function useSignedInHere(signedIn: boolean, device: ImportOnDevice) {
  const marked = useQuery({
    queryKey: [...importQueryKey, "markSignedInHere"],
    queryFn: async () => {
      await device.markSignedInHere();
      return true;
    },
    enabled: signedIn,
    networkMode: "always",
    staleTime: Infinity,
  });
  const saved = useQuery({
    queryKey: [...importQueryKey, "signedInHere"],
    queryFn: device.signedInHere,
    networkMode: "always",
    staleTime: Infinity,
  });
  const signedInHere = marked.data ?? saved.data;
  return { signedInHere: signedInHere === true, reading: !signedIn && saved.isPending };
}

function useRecordedCheck(
  accountId: string | undefined,
  device: ImportOnDevice,
  found: UseQueryResult<{ checked: OldDataChecked }>,
  record: (event: ImportEvent) => void,
) {
  useQuery({
    queryKey: [...importQueryKey, "checked", accountId ?? null],
    queryFn: () =>
      recordCheckOnce({
        device,
        accountId: accountId ?? "",
        checked: found.data?.checked ?? "failed",
        record,
      }),
    enabled: accountId !== undefined && (found.isSuccess || found.isError),
    networkMode: "always",
    staleTime: Infinity,
    retry: false,
  });
}

export function useImportOffer<
  Payload,
  Summary,
  Receipt extends ImportReceipt,
  Key extends readonly unknown[],
>({
  accountId,
  find,
  device,
  receipt,
  record,
}: {
  accountId: string | undefined;
  find: () => Promise<FoundOldData<Payload, Summary>>;
  device: ImportOnDevice;
  receipt: OldApp<Payload, Summary, Receipt, Key>["receipt"];
  record: (event: ImportEvent) => void;
}) {
  const queryClient = useQueryClient();
  const signedIn = accountId !== undefined;
  const [openedAt] = useState(() => new Date());
  const { answer, seen, found, kind, looking } = useOldData(accountId, device, find);
  useRecordedCheck(accountId, device, found, record);
  const { signedInHere, reading } = useSignedInHere(signedIn, device);
  const firstOpened = useQuery({
    queryKey: [...importQueryKey, "firstOpened"],
    queryFn: () => device.firstOpened(new Date()),
    networkMode: "always",
    staleTime: Infinity,
  });
  const server = useQuery({
    ...receipt,
    enabled: signedIn && kind !== undefined && (seen || kind !== "none"),
  });
  const remember = useMutation({
    networkMode: "always",
    mutationFn: (next: ImportAnswer) =>
      accountId === undefined ? Promise.resolve() : device.remember(accountId, next),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: answerKey(accountId) }),
  });
  const offer = importOffer({
    found: kind,
    importedAt: server.data === undefined ? undefined : (server.data?.importedAt ?? null),
    answer,
    firstOpenedAt: firstOpened.data,
    now: openedAt,
  });
  const checking =
    looking ||
    reading ||
    (signedIn &&
      (firstOpened.isPending ||
        (kind !== undefined && kind !== "none" && firstAnswerPending(server))));
  const onPhone = found.isError ? false : found.data && found.data.kind !== "none";
  return {
    oldDataOnPhone: onPhone,
    seen,
    signedInHere,
    found: found.data,
    receipt: server.data,
    offer,
    checking,
    remember: (next: ImportAnswer) => remember.mutateAsync(next),
  };
}
