import { useRefreshLists, useSession, type ListView } from "@tastik/client";
import { Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../language.tsx";
import { AccountDialog } from "../account/account.tsx";
import { ListDialog } from "../lists/list-dialog.tsx";
import { SearchDialog } from "../search/search-dialog.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { SidebarInset, SidebarProvider } from "@quintal/ui/shadcn/sidebar";
import { WorkspaceDialogsContext, type AccountSection } from "./dialogs.ts";
import { WorkspaceSidebar } from "./sidebar.tsx";

export function Workspace() {
  const accountId = useSession().data?.account.id;
  return accountId ? <AccountWorkspace key={accountId} accountId={accountId} /> : null;
}

function clearAnnouncements() {
  document.querySelectorAll("[data-ui-sdk-announcer]").forEach((region) => region.remove());
}

const clearsAnnouncementsWhenGone = () => clearAnnouncements;

function AccountWorkspace({ accountId }: { accountId: string }) {
  const { aiChoice, analytics } = useIntegrations();
  const [choice] = useState(() => aiChoice(accountId));
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [account, setAccount] = useState<{ open: boolean; section: AccountSection }>({
    open: false,
    section: "profile",
  });
  const [listView, setListView] = useState<ListView>("all");
  const { locale } = useLanguage();
  useShortcut("mod+k", () => setSearching(true));
  useShortcut("mod+f", () => setSearching(true));
  const refreshLists = useRefreshLists();
  useShortcut("r", () => void refreshLists());

  return (
    <WorkspaceDialogsContext
      value={{
        aiChoice: choice,
        openSearch: () => setSearching(true),
        openNewList: () => setCreating(true),
        openAccount: (section) => {
          setAccount({ open: true, section });
          analytics.record("screen_viewed", { screen: "account", locale });
        },
        listView,
        setListView,
      }}
    >
      <SidebarProvider ref={clearsAnnouncementsWhenGone}>
        <WorkspaceSidebar />
        <SidebarInset className="min-w-0">
          <Outlet />
        </SidebarInset>
      </SidebarProvider>
      <SearchDialog open={searching} onOpenChange={setSearching} />
      <ListDialog open={creating} onOpenChange={setCreating} />
      <AccountDialog
        open={account.open}
        section={account.section}
        onSectionChange={(section) => setAccount({ ...account, section })}
        onOpenChange={(open) => setAccount({ ...account, open })}
      />
    </WorkspaceDialogsContext>
  );
}
