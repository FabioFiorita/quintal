import { inbox, topicTitle, useProjects, useTopics } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { useNavigate } from "@tanstack/react-router";
import { createContext, use, useState, type ReactNode } from "react";
import { useOpenAccount } from "@/features/account/account-window.tsx";
import { useLanguage } from "@/language.tsx";
import { useShortcut, useShortcutHint } from "@/ui/hooks/use-shortcut.ts";
import { FileCodeIcon, UserIcon } from "@/ui/icons.ts";
import { CommandEmpty, CommandGroup, CommandItem, CommandList, Palette } from "@/ui/palette.tsx";
import { TopicMark } from "./review-row.tsx";

const Open = createContext<() => void>(() => undefined);

export const useOpenSearch = () => use(Open);
export const useSearchKeys = () => useShortcutHint("mod+k");

export function Jump({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = () => setOpen(true);
  useShortcut("mod+k", show);
  return (
    <Open value={show}>
      {children}
      <Search open={open} onClose={() => setOpen(false)} />
    </Open>
  );
}

function Search({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const openAccount = useOpenAccount();
  const topics = useTopics().data ?? [];
  const projects = useProjects().data ?? [];
  const names = new Map(projects.map(({ id, name }) => [id, name]));
  const { open: unmerged, merged, archived } = inbox(topics);
  const go = (topicId: string) => {
    onClose();
    void navigate({ to: "/topics/$topicId/review", params: { topicId } });
  };
  const group = (heading: string, listed: readonly ListedTopic[]) =>
    listed.length === 0 ? null : (
      <CommandGroup heading={heading}>
        {listed.map((topic) => {
          const project = names.get(topic.projectId) ?? "";
          const pullRequest = topic.prNumber ? `#${topic.prNumber}` : "";
          return (
            <CommandItem
              key={topic.id}
              value={topic.id}
              label={topic.title}
              keywords={[project, pullRequest, topic.branch ?? "", ...topic.labels].filter(Boolean)}
              onSelect={() => go(topic.id)}
            >
              <TopicMark topic={topic} />
              <span className="flex-1 truncate">{topicTitle(topic)}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {pullRequest}
              </span>
              <span className="max-w-2/5 shrink-0 truncate text-xs text-muted-foreground">
                {project}
              </span>
            </CommandItem>
          );
        })}
      </CommandGroup>
    );
  return (
    <Palette open={open} onClose={onClose} title={t("search.title")} description={t("search.body")}>
      <CommandEmpty>{t("search.none")}</CommandEmpty>
      <CommandList className="max-h-[58dvh]">
        {group(t("sidebar.title"), unmerged)}
        {group(t("sidebar.merged"), merged)}
        {group(t("archive.title"), archived)}
        <CommandGroup heading={t("search.more")}>
          {projects.map(({ id, name }) => (
            <CommandItem
              key={id}
              value={`samples ${id}`}
              label={`${t("samples.title")} ${name}`}
              onSelect={() => {
                onClose();
                void navigate({ to: "/projects/$projectId/samples", params: { projectId: id } });
              }}
            >
              <FileCodeIcon aria-hidden="true" />
              <span className="flex-1">{t("samples.title")}</span>
              <span className="max-w-2/5 shrink-0 truncate text-xs text-muted-foreground">
                {name}
              </span>
            </CommandItem>
          ))}
          <CommandItem
            value="account"
            label={t("account.title")}
            onSelect={() => {
              onClose();
              openAccount("profile");
            }}
          >
            <UserIcon aria-hidden="true" />
            {t("account.title")}
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Palette>
  );
}
