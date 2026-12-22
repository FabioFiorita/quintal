import { useSession, useSignOut } from "@tastik/client";
import { useNavigate } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { useLanguage } from "../../language.tsx";
import { BotIcon, LogOutIcon, UserIcon } from "../../ui/icons.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/menu.tsx";
import { Avatar, AvatarFallback } from "@quintal/ui/shadcn/avatar";

export function useAccountName() {
  const account = useSession().data?.account;
  const email = account?.email ?? "";
  const shown = account?.name || email;
  return {
    signedIn: account !== undefined,
    shown,
    email,
    name: account?.name ?? "",
    initial: shown.trim().charAt(0).toUpperCase(),
  };
}

export function AccountAvatar({ initial }: { initial: string }) {
  return (
    <Avatar className="size-8 rounded-sm after:rounded-sm">
      <AvatarFallback className="rounded-sm bg-sidebar-primary text-sm font-medium text-sidebar-primary-foreground">
        {initial}
      </AvatarFallback>
    </Avatar>
  );
}

export function AccountMenuContent({
  onAccount,
  onAssistants,
  ...props
}: Omit<ComponentProps<typeof DropdownMenuContent>, "children" | "className"> & {
  onAccount: () => void;
  onAssistants?: () => void;
}) {
  const { t } = useLanguage();
  const signOut = useSignOut();
  const navigate = useNavigate();
  return (
    <DropdownMenuContent sideOffset={8} className="w-56" {...props}>
      <DropdownMenuItem onSelect={onAccount}>
        <UserIcon />
        {t("account.title")}
      </DropdownMenuItem>
      {onAssistants === undefined ? null : (
        <DropdownMenuItem onSelect={onAssistants}>
          <BotIcon />
          {t("assistants.title")}
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem
        loading={signOut.isPending}
        onSelect={() =>
          signOut.mutate(undefined, {
            onSettled: () => void navigate({ to: "/welcome", ignoreBlocker: true }),
          })
        }
      >
        <LogOutIcon />
        {t("app.signOut")}
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

export function AccountMenu() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { signedIn, shown, initial } = useAccountName();
  if (!signedIn) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("account.menu", { name: shown })}
        className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AccountAvatar initial={initial} />
      </DropdownMenuTrigger>
      <AccountMenuContent align="end" onAccount={() => void navigate({ to: "/account" })} />
    </DropdownMenu>
  );
}
