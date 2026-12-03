import { useSession, useSignOut } from "@tastik/client";
import { Link, useNavigate } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/button.tsx";

export function SignOut() {
  const { t } = useLanguage();
  const session = useSession();
  const signOut = useSignOut();
  const navigate = useNavigate();
  if (!session.data) return null;
  return (
    <div className="flex min-w-0 items-center justify-end gap-1">
      <Link
        to="/account"
        className="inline-flex min-h-11 shrink-0 items-center rounded-[10px] px-3 text-[15px] font-medium whitespace-nowrap text-text-quiet hover:bg-control-hover hover:text-text"
      >
        {t("account.title")}
      </Link>
      <Button
        tone="quiet"
        type="button"
        disabled={signOut.isPending}
        onClick={() =>
          signOut.mutate(undefined, { onSettled: () => void navigate({ to: "/sign-in" }) })
        }
      >
        {t("app.signOut")}
      </Button>
    </div>
  );
}
