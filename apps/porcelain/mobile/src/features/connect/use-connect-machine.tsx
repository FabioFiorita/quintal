import { refusal, refusedWith } from "@porcelain/client";
import { useMutation } from "@tanstack/react-query";
import { useLanguage } from "../../language.ts";
import { connectTo } from "../../machine.ts";
import { Note, Words } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

export const useConnectMachine = () => useMutation({ mutationFn: connectTo });

export function ConnectProblem({ error }: { error: unknown }) {
  const { t } = useLanguage();
  if (!error) return null;
  if (refusedWith(error, "not_connected")) {
    return (
      <Note>
        <Words size="small">{t("pair.refused")}</Words>
      </Note>
    );
  }
  return (
    <Note>
      {refusal(error) ? (
        <Failure error={error} />
      ) : (
        <>
          <Words size="small" face="strong">
            {t("unreachable.title")}
          </Words>
          <Words size="small">{t("unreachable.body")}</Words>
        </>
      )}
    </Note>
  );
}
