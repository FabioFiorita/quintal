import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { ImportOnDevice } from "../client/device.ts";
import { importOffer, type FoundOldData, type ImportAnswer } from "../client/offer.ts";

export const importQueryKey = ["quintal", "import"] as const;
const foundKey = [...importQueryKey, "found"] as const;
const answerKey = (accountId: string | undefined) =>
  [...importQueryKey, "answer", accountId ?? null] as const;

function firstAnswerPending({ isPending, fetchStatus, isFetched }: UseQueryResult) {
  return isPending && fetchStatus === "fetching" && !isFetched;
}

export function useImportOffer<Payload, Summary, Receipt, Key extends readonly unknown[]>({
  accountId,
  find,
  device,
  receipt,
  imported,
}: {
  accountId: string | undefined;
  find: () => Promise<FoundOldData<Payload, Summary>>;
  device: ImportOnDevice;
  receipt: UseQueryOptions<Receipt, Error, Receipt, Key>;
  imported: (receipt: Receipt) => boolean;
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
  const seen = answer.data === "seen";
  const found = useQuery({
    queryKey: foundKey,
    queryFn: find,
    enabled: signedIn && answer.data !== undefined && !seen,
    networkMode: "always",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
  const kind = seen || found.isError ? "none" : found.data?.kind;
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
    imported: server.data === undefined ? undefined : imported(server.data),
    answer: answer.data,
  });
  const checking =
    signedIn &&
    (answer.isPending ||
      (answer.data !== undefined && !seen && found.isPending) ||
      (kind !== undefined && kind !== "none" && firstAnswerPending(server)));
  return {
    found: found.data,
    receipt: server.data,
    offer,
    checking,
    remember: (next: ImportAnswer) => remember.mutateAsync(next),
  };
}
