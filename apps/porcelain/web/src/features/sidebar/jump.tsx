import { isArchived, topicTitle, useProjects, useTopics, waitsForReview } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { useNavigate } from "@tanstack/react-router";
import { createContext, use, useState, type ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { useShortcut, useShortcutHint } from "@/ui/hooks/use-shortcut.ts";
import { FileCodeIcon, SettingsIcon } from "@/ui/icons.ts";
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
  const topics = useTopics().data ?? [];
  const projects = useProjects().data ?? [];
  const names = new Map(projects.map(({ id, name }) => [id, name]));
  const listed = topics.filter((topic) => !isArchived(topic));
  const [waiting, rest] = [
    listed.filter(waitsForReview),
    listed.filter((topic) => !waitsForReview(topic)),
  ];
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
              keywords={[project, pullRequest, topic.branch ?? ""].filter(Boolean)}
              onSelect={() => go(topic.id)}
            >
              <TopicMark topic={topic} />
              <span className="flex-1 truncate">{topicTitle(topic)}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {pullRequest}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{project}</span>
            </CommandItem>
          );
        })}
      </CommandGroup>
    );
  return (
    <Palette open={open} onClose={onClose} title={t("search.title")} description={t("search.body")}>
      <CommandEmpty>{t("search.none")}</CommandEmpty>
      <CommandList className="max-h-[58dvh]">
        {group(t("sidebar.needsYou"), waiting)}
        {group(t(waiting.length > 0 ? "search.others" : "sidebar.title"), rest)}
        {group(t("archive.title"), topics.filter(isArchived))}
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
              <span className="shrink-0 text-xs text-muted-foreground">{name}</span>
            </CommandItem>
          ))}
          <CommandItem
            value="settings"
            label={t("view.settings")}
            onSelect={() => {
              onClose();
              void navigate({ to: "/settings" });
            }}
          >
            <SettingsIcon aria-hidden="true" />
            {t("view.settings")}
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Palette>
  );
}
