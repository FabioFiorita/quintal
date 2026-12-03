import { useSession, useSignOut } from "@tastik/client";
import { Link, useNavigate } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";

export function SignOut() {
  const { t } = useLanguage();
  const session = useSession();
  const signOut = useSignOut();
  const navigate = useNavigate();
  if (!session.data) return null;
  return (
    <div className="flex min-w-0 items-center justify-end gap-1">
      <Link to="/account" className={buttonVariants({ variant: "ghost" })}>
        {t("account.title")}
      </Link>
      <Button
        variant="ghost"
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
