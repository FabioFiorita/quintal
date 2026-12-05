import {
  listsInView,
  sortedLists,
  useLists,
  usePreferences,
  useSession,
  useSignOut,
} from "@tastik/client";
import { newAccountPreferences } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { SortLists } from "../lists/sort-lists.tsx";
import { Invitations } from "../sharing/invitations.tsx";
import {
  BotIcon,
  ChevronsUpDownIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  UserIcon,
  UsersIcon,
} from "../../ui/icons.ts";
import { ListMark } from "../../ui/list-badge.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/menu.tsx";
import { useShortcutHint } from "../../ui/shortcuts.ts";
import { Avatar, AvatarFallback } from "@quintal/ui/shadcn/avatar";
import { Button } from "@quintal/ui/shadcn/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@quintal/ui/shadcn/sidebar";
import { useWorkspace } from "./dialogs.ts";

export function WorkspaceSidebar() {
  const { t } = useLanguage();
  const { isMobile, setOpenMobile } = useSidebar();
  const { openSearch, openNewList } = useWorkspace();
  const hint = useShortcutHint("mod+k");
  const closeOnPhone = () => setOpenMobile(false);

  return (
    <Sidebar>
      <SidebarHeader className="flex-row items-center justify-between gap-2 px-3 pt-3 pb-1">
        <Link
          to="/"
          onClick={closeOnPhone}
          aria-label={t("app.home")}
          className="inline-flex min-w-0 items-center gap-2 rounded-sm px-1 py-1 font-heading text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <img
            className="size-7 rounded-lg"
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=""
            width="28"
            height="28"
          />
          Tastik
        </Link>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground"
          aria-label={t("search.title")}
          aria-keyshortcuts={hint.ariaKeyshortcuts}
          title={`${t("search.title")} (${hint.text})`}
          onClick={() => {
            closeOnPhone();
            openSearch();
          }}
        >
          <SearchIcon />
        </Button>
      </SidebarHeader>
      <SidebarContent className="overscroll-contain">
        {isMobile ? null : <Invitations compact />}
        <SidebarGroup>
          <div className="flex h-8 items-center justify-between gap-1 pr-1 pl-3">
            <h2 className="text-xs font-medium text-sidebar-foreground/70">{t("lists.title")}</h2>
            <div className="flex items-center">
              <SortLists size="icon-xs" />
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label={t("lists.new")}
                title={t("lists.new")}
                onClick={() => {
                  closeOnPhone();
                  openNewList();
                }}
              >
                <PlusIcon />
              </Button>
            </div>
          </div>
          <SidebarGroupContent>
            <SidebarLists onOpen={closeOnPhone} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-2">
        <AccountMenu />
      </SidebarFooter>
    </Sidebar>
  );
}

function SidebarLists({ onOpen }: { onOpen: () => void }) {
  const { t, locale } = useLanguage();
  const number = numbers(locale);
  const lists = useLists();
  const preferences = usePreferences();
  const { listView } = useWorkspace();
  const openId = useParams({ strict: false, select: (params) => params.listId });
  const sort = (preferences.data ?? newAccountPreferences).listSort;
  const { lists: visible } = listsInView(lists.data ?? [], listView);

  return (
    <SidebarMenu aria-label={t("lists.title")}>
      {sortedLists(visible, sort).map((list) => (
        <SidebarMenuItem key={list.id}>
          <SidebarMenuButton
            isActive={list.id === openId}
            className="h-9 rounded-sm pr-9"
            render={
              <Link
                to="/lists/$listId"
                params={{ listId: list.id }}
                onClick={onOpen}
                aria-current={list.id === openId ? "page" : undefined}
              />
            }
          >
            <ListMark glyph={list.icon} tone={list.color} />
            <span className="truncate">{list.name}</span>
            {list.shared ? (
              <UsersIcon
                aria-label={t("sharing.shared")}
                role="img"
                className="text-sidebar-foreground/50"
              />
            ) : null}
          </SidebarMenuButton>
          {list.itemCount === list.doneCount ? null : (
            <SidebarMenuBadge className="text-sidebar-foreground/60">
              {number(list.itemCount - list.doneCount)}
            </SidebarMenuBadge>
          )}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

function AccountMenu() {
  const { t } = useLanguage();
  const account = useSession().data?.account;
  const signOut = useSignOut();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const { openAccount } = useWorkspace();
  const email = account?.email ?? "";
  const shown = account?.name || email;
  const initial = shown.trim().charAt(0).toUpperCase();
  const open = (section: "account" | "assistants") => {
    setOpenMobile(false);
    openAccount(section);
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="h-12 rounded-sm aria-expanded:bg-sidebar-accent"
                aria-label={t("account.menu", { name: shown })}
              />
            }
          >
            <Avatar className="size-8 rounded-sm after:rounded-sm">
              <AvatarFallback className="rounded-sm bg-sidebar-primary text-sm font-medium text-sidebar-primary-foreground">
                {initial}
              </AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate font-medium">{shown}</span>
              {account?.name ? (
                <span className="truncate text-xs text-sidebar-foreground/60">{email}</span>
              ) : null}
            </span>
            <ChevronsUpDownIcon className="ml-auto text-sidebar-foreground/60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align="end"
            sideOffset={8}
            className="w-56"
          >
            <DropdownMenuItem onSelect={() => open("account")}>
              <UserIcon />
              {t("account.title")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => open("assistants")}>
              <BotIcon />
              {t("assistants.title")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={signOut.isPending}
              onSelect={() =>
                signOut.mutate(undefined, { onSettled: () => void navigate({ to: "/sign-in" }) })
              }
            >
              <LogOutIcon />
              {t("app.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
