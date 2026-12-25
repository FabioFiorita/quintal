import type { QueryObserverResult } from "@tanstack/react-query";
import { useState } from "react";
import type { Session } from "../contracts/schemas.ts";
import type { AccountWordingKey } from "../locales/index.ts";
import type { AccountMutation, ScreenProduct } from "./screen-product.ts";

export interface SessionCheck {
  data: Session | null | undefined;
  isFetching: boolean;
  refetch: () => Promise<Pick<QueryObserverResult<Session | null>, "data" | "error">>;
}

type Notice = { kind: "notYet" } | { kind: "resent" } | { kind: "problem"; message: string };

export function useVerifyEmail(
  product: ScreenProduct<AccountWordingKey>,
  session: SessionCheck,
  resendVerification: AccountMutation<void>,
) {
  const [notice, setNotice] = useState<Notice>();
  const problem = (error: unknown) =>
    setNotice({ kind: "problem", message: product.failure(error).message });

  function check() {
    if (session.isFetching) return;
    setNotice(undefined);
    void session.refetch().then(({ data, error }) => {
      if (error) problem(error);
      else if (data && !data.account.emailVerified) setNotice({ kind: "notYet" });
    });
  }

  function resend() {
    if (resendVerification.isPending) return;
    setNotice(undefined);
    resendVerification.mutate(undefined, {
      onSuccess: () => setNotice({ kind: "resent" }),
      onError: problem,
    });
  }

  return {
    email: session.data?.account.email ?? "",
    notice,
    checking: session.isFetching,
    resending: resendVerification.isPending,
    check,
    resend,
  };
}
