import { Dialog, DialogTitle } from "@quintal/ui/shadcn/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@quintal/ui/shadcn/tabs";
import { Button, DialogContent, useMediaQuery } from "@quintal/ui/web";
import { LogOutIcon } from "lucide-react";
import { useRef, type ReactNode } from "react";
import type { AccountLinks, OwnAccountSection } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";
import { StaysOpen } from "./stays-open.ts";

export interface AccountSectionChoice<Section extends string> {
  section: Section;
  onSectionChange: (section: Section) => void;
}

interface AccountTabsProps<Section extends string> extends AccountSectionChoice<Section> {
  sections: readonly OwnAccountSection<Section>[];
  links: AccountLinks;
  signingOut: boolean;
  onSignOut: () => void;
}

export function AccountDialog<Section extends string>({
  open,
  onOpenChange,
  ...tabs
}: AccountTabsProps<Section> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useWebAccountLanguage();
  const sidebar = useMediaQuery("(min-width: 640px)");
  const orientation = sidebar ? "vertical" : "horizontal";
  const shownOnce = useRef<HTMLUListElement>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (details.reason === "outside-press" && shownOnce.current) details.cancel();
        else onOpenChange(next);
      }}
    >
      <DialogContent
        className="flex h-[min(620px,85dvh)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl lg:max-w-3xl lg:flex-row"
        closeLabel={t("app.close")}
      >
        <AccountTabs
          {...tabs}
          orientation={orientation}
          className="min-h-0 flex-1 gap-0 lg:flex-row"
        >
          <div className="grid shrink-0 gap-3 px-3 pt-4 lg:flex lg:w-52 lg:flex-col lg:gap-4 lg:border-r lg:bg-sidebar lg:px-3 lg:pt-5 lg:pb-3">
            <DialogTitle className="flex h-9 items-center px-1 pr-10 font-heading text-lg lg:px-2.5 lg:pr-0">
              {t("account.title")}
            </DialogTitle>
            <AccountTabsList {...tabs} orientation={orientation} />
            {sidebar ? <AccountFooter {...tabs} layout="sidebar" className="mt-auto" /> : null}
          </div>
          <div className="grid min-h-0 flex-1 content-start gap-7 overflow-y-auto overscroll-contain px-3 py-4 lg:p-6 lg:pt-14">
            <StaysOpen value={shownOnce}>
              <AccountPanels {...tabs} />
            </StaysOpen>
            {sidebar ? null : <AccountFooter {...tabs} layout="below" className="border-t pt-3" />}
          </div>
        </AccountTabs>
      </DialogContent>
    </Dialog>
  );
}

export function AccountOnPage<Section extends string>(tabs: AccountTabsProps<Section>) {
  return (
    <AccountTabs
      {...tabs}
      orientation="horizontal"
      className="mx-auto w-full max-w-2xl gap-6 px-4 py-6 sm:py-8"
    >
      <AccountTabsList {...tabs} orientation="horizontal" />
      <div className="grid content-start gap-7">
        <AccountPanels {...tabs} />
        <AccountFooter {...tabs} layout="below" className="border-t pt-3" />
      </div>
    </AccountTabs>
  );
}

function AccountTabs<Section extends string>({
  section,
  sections,
  onSectionChange,
  orientation,
  className,
  children,
}: AccountTabsProps<Section> & {
  orientation: "vertical" | "horizontal";
  className: string;
  children: ReactNode;
}) {
  return (
    <Tabs
      value={section}
      onValueChange={(value) => {
        const next = sections.find(({ id }) => id === value);
        if (next !== undefined) onSectionChange(next.id);
      }}
      orientation={orientation}
      className={className}
    >
      {children}
    </Tabs>
  );
}

function AccountTabsList<Section extends string>({
  sections,
  orientation,
}: AccountTabsProps<Section> & { orientation: "vertical" | "horizontal" }) {
  const vertical = orientation === "vertical";
  return (
    <TabsList
      className={`w-full rounded-none bg-transparent p-0 group-data-horizontal/tabs:h-auto ${
        vertical ? "items-stretch gap-1" : "flex gap-0.5 border-b pb-2 md:gap-1"
      }`}
    >
      {sections.map(({ id, icon, label }) => (
        <TabsTrigger
          key={id}
          value={id}
          className={`rounded-md text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground data-[selected]:bg-sidebar-accent data-[selected]:text-sidebar-accent-foreground dark:text-muted-foreground dark:data-[selected]:border-transparent dark:data-[selected]:bg-sidebar-accent ${
            vertical
              ? "h-9 justify-start gap-2.5 px-2.5"
              : "h-auto min-w-0 flex-auto flex-col gap-1 px-1 py-2 text-xs md:flex-row md:gap-2 md:px-2 md:text-sm"
          }`}
        >
          {icon}
          <span className="max-w-full truncate">{label}</span>
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

function AccountPanels<Section extends string>({ sections }: AccountTabsProps<Section>) {
  return sections.map(({ id, panel }) => (
    <TabsContent key={id} value={id} className="grid content-start gap-7">
      {panel}
    </TabsContent>
  ));
}

function AccountFooter<Section extends string>({
  links,
  signingOut,
  onSignOut,
  layout,
  className,
}: AccountTabsProps<Section> & { layout: "sidebar" | "below"; className: string }) {
  const { t } = useWebAccountLanguage();
  const sidebar = layout === "sidebar";
  const shown = [
    { label: t("help.privacy"), href: links.privacy },
    { label: t("help.terms"), href: links.terms },
    { label: t("help.support"), href: links.support },
  ];
  return (
    <div className={`grid justify-items-start gap-1 ${className}`}>
      <nav
        aria-label={t("account.legal")}
        className={`flex flex-wrap gap-x-4 ${sidebar ? "flex-col px-2.5" : ""}`}
      >
        {shown.map(({ label, href }) =>
          href === undefined ? null : (
            <a
              key={href}
              className="inline-flex min-h-8 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              href={href}
              {...(href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" })}
            >
              {label}
            </a>
          ),
        )}
      </nav>
      <Button
        variant="ghost"
        type="button"
        className={`rounded-md text-muted-foreground ${
          sidebar
            ? "w-full justify-start gap-2.5 px-2.5 hover:bg-sidebar-accent/60"
            : "-ml-2.5 px-2.5"
        }`}
        loading={signingOut}
        onClick={onSignOut}
      >
        <LogOutIcon aria-hidden="true" />
        {t("account.signOut")}
      </Button>
    </div>
  );
}
