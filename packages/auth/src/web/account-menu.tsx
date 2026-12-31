import { Avatar, AvatarFallback } from "@quintal/ui/shadcn/avatar";
import {
  DropdownMenu,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@quintal/ui/shadcn/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@quintal/ui/shadcn/sidebar";
import { DropdownMenuContent, DropdownMenuItem } from "@quintal/ui/web";
import { ChevronsUpDownIcon, LogOutIcon, UserIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import type { Session } from "../contracts/schemas.ts";
import { useWebAccountLanguage } from "./account-language.ts";

export interface AccountMenuShortcut {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
}

interface AccountMenuProps {
  account: Session["account"];
  signingOut: boolean;
  onSignOut: () => void;
  onAccount: () => void;
}

function shownName({ name, email }: Session["account"]) {
  return name || email;
}

function AccountAvatar({ account }: { account: Session["account"] }) {
  return (
    <Avatar className="size-8 rounded-sm after:rounded-sm">
      <AvatarFallback className="rounded-sm bg-sidebar-primary text-sm font-medium text-sidebar-primary-foreground">
        {shownName(account).trim().charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

function AccountMenuContent({
  signingOut,
  onSignOut,
  onAccount,
  shortcuts,
  ...place
}: Omit<AccountMenuProps, "account"> & {
  shortcuts?: readonly AccountMenuShortcut[];
} & Pick<ComponentProps<typeof DropdownMenuContent>, "side" | "align">) {
  const { t } = useWebAccountLanguage();
  return (
    <DropdownMenuContent sideOffset={8} className="w-56" {...place}>
      <DropdownMenuItem onSelect={onAccount}>
        <UserIcon />
        {t("account.title")}
      </DropdownMenuItem>
      {shortcuts?.map(({ label, icon, onSelect }) => (
        <DropdownMenuItem key={label} onSelect={onSelect}>
          {icon}
          {label}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem loading={signingOut} onSelect={onSignOut}>
        <LogOutIcon />
        {t("account.signOut")}
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

export function AccountMenu({ account, ...menu }: AccountMenuProps) {
  const { t } = useWebAccountLanguage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("account.menu", { name: shownName(account) })}
        className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AccountAvatar account={account} />
      </DropdownMenuTrigger>
      <AccountMenuContent align="end" {...menu} />
    </DropdownMenu>
  );
}

export function AccountRow({
  account,
  ...menu
}: AccountMenuProps & { shortcuts: readonly AccountMenuShortcut[] }) {
  const { t } = useWebAccountLanguage();
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu className="min-w-0 flex-1">
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="h-12 rounded-sm aria-expanded:bg-sidebar-accent"
                aria-label={t("account.menu", { name: shownName(account) })}
              />
            }
          >
            <AccountAvatar account={account} />
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate font-medium">{shownName(account)}</span>
              {account.name ? (
                <span className="truncate text-xs text-sidebar-foreground/60">{account.email}</span>
              ) : null}
            </span>
            <ChevronsUpDownIcon className="ml-auto text-sidebar-foreground/60" />
          </DropdownMenuTrigger>
          <AccountMenuContent side={isMobile ? "top" : "right"} align="end" {...menu} />
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
