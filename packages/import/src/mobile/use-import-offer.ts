import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { firstAnswerPending } from "@quintal/ui/queries";
import { recordCheckOnce, type ImportOnDevice } from "../client/device.ts";
import type { ImportEvent } from "../contracts/events.ts";
import { importOffer, type FoundOldData, type ImportAnswer } from "../client/offer.ts";

export const importQueryKey = ["quintal", "import"] as const;
const foundKey = [...importQueryKey, "found"] as const;
const answerKey = (accountId: string | undefined) =>
  [...importQueryKey, "answer", accountId ?? null] as const;

export function useImportOffer<Payload, Summary, Receipt, Key extends readonly unknown[]>({
  accountId,
  find,
  device,
  receipt,
  importedAt,
  record,
}: {
  accountId: string | undefined;
  find: () => Promise<FoundOldData<Payload, Summary>>;
  device: ImportOnDevice;
  receipt: UseQueryOptions<Receipt, Error, Receipt, Key>;
  importedAt: (receipt: Receipt) => string | null;
  record: (event: ImportEvent) => void;
}) {
  const queryClient = useQueryClient();
  const signedIn = accountId !== undefined;
  const answer = useQuery({
    queryKey: answerKey(accountId),
    queryFn: () => device.answer(accountId ?? ""),
    enabled: signedIn,
    networkMode: "always",
    staleTime: Infinity,
  });
  const firstOpened = useQuery({
    queryKey: [...importQueryKey, "firstOpened"],
    queryFn: () => device.firstOpened(new Date()),
    networkMode: "always",
    staleTime: Infinity,
  });
  const seen = answer.data === "seen";
  const found = useQuery({
    queryKey: foundKey,
    queryFn: find,
    enabled: !signedIn || (answer.data !== undefined && !seen),
    networkMode: "always",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
  const kind = seen || found.isError ? "none" : found.data?.kind;
  useQuery({
    queryKey: [...importQueryKey, "checked", accountId ?? null],
    queryFn: () =>
      recordCheckOnce({
        device,
        accountId: accountId ?? "",
        checked: found.data?.checked ?? "failed",
        record,
      }),
    enabled: signedIn && (found.isSuccess || found.isError),
    networkMode: "always",
    staleTime: Infinity,
    retry: false,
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
    importedAt: server.data === undefined ? undefined : importedAt(server.data),
    answer: answer.data,
    firstOpenedAt: firstOpened.data,
    now: new Date(),
  });
  const checking = signedIn
    ? answer.isPending ||
      firstOpened.isPending ||
      (answer.data !== undefined && !seen && found.isPending) ||
      (kind !== undefined && kind !== "none" && firstAnswerPending(server))
    : found.isPending;
  const onPhone = found.isError ? false : found.data && found.data.kind !== "none";
  return {
    oldDataOnPhone: onPhone,
    seen,
    found: found.data,
    receipt: server.data,
    offer,
    checking,
    remember: (next: ImportAnswer) => remember.mutateAsync(next),
  };
}
