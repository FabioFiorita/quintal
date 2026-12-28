import { useProjects, useTopics, waitsForReview } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { useNavigate } from "@tanstack/react-router";
import { createContext, use, useState, type ReactNode } from "react";
import { AddProject } from "@/features/projects/add-project.tsx";
import { useLanguage } from "@/language.tsx";
import { useShortcut, useShortcutHint } from "@/ui/hooks/use-shortcut.ts";
import { PlusIcon, SettingsIcon } from "@/ui/icons.ts";
import { CommandEmpty, CommandGroup, CommandItem, CommandList, Palette } from "@/ui/palette.tsx";
import { TopicMark } from "./topic-row.tsx";

type Opened = "search" | "project";

const Open = createContext<(what: Opened) => void>(() => undefined);

export const useOpen = () => use(Open);
export const useSearchKeys = () => useShortcutHint("mod+k");

export function Jump({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<Opened>();
  const close = () => setOpened(undefined);
  useShortcut("mod+k", () => setOpened("search"));
  return (
    <Open value={setOpened}>
      {children}
      <Search
        open={opened === "search"}
        onClose={close}
        onAddProject={() => setOpened("project")}
      />
      <AddProject open={opened === "project"} onClose={close} />
    </Open>
  );
}

function Search({
  open,
  onClose,
  onAddProject,
}: {
  open: boolean;
  onClose: () => void;
  onAddProject: () => void;
}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const topics = useTopics().data ?? [];
  const projects = useProjects().data ?? [];
  const names = new Map(projects.map(({ id, name }) => [id, name]));
  const [waiting, rest] = [
    topics.filter(waitsForReview),
    topics.filter((topic) => !waitsForReview(topic)),
  ];
  const go = (topicId: string) => {
    onClose();
    void navigate({ to: "/topics/$topicId/$view", params: { topicId, view: "explainer" } });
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
              <span className="flex-1 truncate">{topic.title}</span>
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
        {group(t("sidebar.toReview"), waiting)}
        {group(t(waiting.length > 0 ? "search.others" : "sidebar.title"), rest)}
        <CommandGroup heading={t("search.more")}>
          <CommandItem value="project" label={t("project.add")} onSelect={onAddProject}>
            <PlusIcon aria-hidden="true" />
            {t("project.add")}
          </CommandItem>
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
