import { useSession, useSignOut } from "@tastik/client";
import { useNavigate } from "@tanstack/react-router";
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
      <p className="hidden min-w-0 truncate text-[14px] text-text-quiet sm:block">
        {t("app.signedInAs", { email: session.data.account.email })}
      </p>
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
