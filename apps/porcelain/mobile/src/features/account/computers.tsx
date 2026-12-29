import { accountFailureWord } from "@porcelain/client/account";
import type { Computer } from "@porcelain/contracts";
import { useMutation } from "@tanstack/react-query";
import { useLanguage } from "../../language.ts";
import { openComputer } from "../../machine.ts";
import { LinkRow, Rows, Text } from "../../ui/index.ts";

export const useOpenComputer = () => useMutation({ mutationFn: openComputer });

export function useOpeningProblem(error: unknown) {
  const { t } = useLanguage();
  if (!error) return undefined;
  if (error instanceof TypeError) return `${t("unreachable.title")}. ${t("away.failed")}`;
  return t(accountFailureWord(error));
}

export function Computers({
  title,
  computers,
  onOpened,
}: {
  title?: string;
  computers: readonly Computer[];
  onOpened?: () => void;
}) {
  const { t } = useLanguage();
  const open = useOpenComputer();
  const problem = useOpeningProblem(open.error);
  return (
    <>
      <Rows title={title}>
        {computers.map(({ id, name, online }) => {
          const isOpening = open.isPending && open.variables === id;
          return (
            <LinkRow
              key={id}
              label={name}
              detail={
                isOpening
                  ? t("account.opening", { name })
                  : t(online ? "account.online" : "account.offline")
              }
              accessibilityLabel={t("account.openNamed", { name })}
              onPress={() => {
                if (!open.isPending) open.mutate(id, { onSuccess: onOpened });
              }}
            />
          );
        })}
      </Rows>
      {problem ? <Text variant="error">{problem}</Text> : null}
    </>
  );
}
