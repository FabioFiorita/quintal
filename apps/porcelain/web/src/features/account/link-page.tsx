import { porcelain, refusedWith, useApproveLink, useLinkRequest } from "@porcelain/client";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Frame } from "@/features/frame.tsx";
import { Problem } from "./problem.tsx";

const route = getRouteApi("/_signedIn/link/$code");

export function LinkPage() {
  const { t } = useLanguage();
  const { code } = route.useParams();
  const email = porcelain.useSession().data?.account.email ?? "";
  const router = useRouter();
  const { data: request, error, isFetching, refetch } = useLinkRequest(code);
  const approve = useApproveLink();

  if (refusedWith(error, "not_found") || refusedWith(approve.error, "not_found")) {
    return (
      <Frame title={t("account.approve.gone.title")} body={t("account.approve.gone")}>
        <Button className="self-start" render={<Link to="/" />}>
          {t("lost.back")}
        </Button>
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
