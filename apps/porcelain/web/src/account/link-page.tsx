import { refusedWith, useApproveLink, useLinkRequest } from "@porcelain/client/account";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Frame } from "./frame.tsx";
import { ToComputers } from "./problem-pages.tsx";
import { Problem } from "./problem.tsx";

const route = getRouteApi("/signedIn/link/$code");

export function LinkPage() {
  const { t } = useLanguage();
  const { code } = route.useParams();
  const { email } = route.useRouteContext();
  const router = useRouter();
  const { data: request, error, isFetching, refetch } = useLinkRequest(code);
  const approve = useApproveLink();

  if (refusedWith(error, "not_found") || refusedWith(approve.error, "not_found")) {
    return (
      <Frame title={t("account.approve.gone.title")} body={t("account.approve.gone")}>
        <ToComputers />
      </Frame>
    );
  }
  if (!request) {
    return error ? (
      <Frame title={t("error.title")}>
        <Problem
          error={error}
          action={
            <Button compact loading={isFetching} onClick={() => void refetch()}>
              {t("app.retry")}
            </Button>
          }
        />
      </Frame>
    ) : (
      <div aria-busy="true" className="h-dvh bg-background" />
    );
  }
  return (
    <Frame
      title={t("account.approve.title", { name: request.name })}
      body={t("account.approve.body", { email })}
    >
      {approve.error ? <Problem error={approve.error} /> : null}
      <Button
        variant="default"
        className="self-start"
        loading={approve.isPending}
        onClick={() =>
          approve.mutate(code, {
            onSuccess: () => void router.navigate({ to: "/", replace: true }),
          })
        }
      >
        {t("account.approve")}
      </Button>
    </Frame>
  );
}
