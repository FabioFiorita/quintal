import {
  type Checker,
  type CheckerChoice,
  checkers,
  claudeModels,
  efforts,
  type Project,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { useComputerWith } from "../account/account.ts";
import { useProjects } from "../account/machines.ts";
import { useChangeProject } from "./change-project.ts";
import { agentNames } from "../../words.ts";

const modelNames: ReadonlyMap<string, string> = new Map([
  ["opus", "Opus"],
  ["sonnet", "Sonnet"],
  ["haiku", "Haiku"],
  ["fable", "Fable"],
]);
const folderExamples: Record<Checker, string> = {
  claude: "~/.claude-work",
  codex: "~/.codex-work",
};

const usual = "usual";
type Effort = NonNullable<CheckerChoice["effort"]>;

export interface ProjectSetup {
  readonly agent: Checker | "";
  readonly account: "usual" | "other" | "";
  readonly folder: string;
  readonly model: string;
  readonly effort: Effort | typeof usual;
  readonly finds: "onlyMe" | "byItself";
  readonly asks: "onlyMe" | "byItself";
}

const folderOf = (project: Project, agent: Checker) => project[`${agent}Folder`];

export function projectWords(t: Translate, project: Project) {
  const { checker, asksSince } = project;
  if (!checker) return t("setup.none");
  const { agent, model, effort } = checker;
  return [
    agentNames[agent],
    model && (modelNames.get(model) ?? model),
    effort && t(`setup.effort.${effort}`),
    folderOf(project, agent),
    t(asksSince === null ? "ask.when.onlyMe" : "ask.when.byItself"),
  ]
    .filter(Boolean)
    .join(" · ");
}

function startOf(like: Project | undefined, given: Checker | undefined) {
  const checker = like?.checker;
  if (checker && (given === undefined || checker.agent === given)) return checker;
  return { agent: given ?? "", model: null, effort: null } as const;
}

function setupOf(project: Project, others: readonly Project[]): ProjectSetup {
  const like = project.checker
    ? project
    : others
        .filter(({ checker }) => checker !== null)
        .sort((one, other) => other.updatedAt.localeCompare(one.updatedAt))[0];
  const given = checkers.find((agent) => folderOf(project, agent) !== null);
  const { agent, model, effort } = startOf(like, given);
  const asks = project.asksSince ?? like?.asksSince;
  return {
    agent,
    account: given ? "other" : project.checker ? "usual" : "",
    folder: (given && folderOf(project, given)) ?? "",
    model: model ?? usual,
    effort: effort ?? usual,
    finds: project.findsPlacesIn ? "byItself" : "onlyMe",
    asks: asks ? "byItself" : "onlyMe",
  };
}

function changesFor(
  { agent, account, folder, model, effort, finds, asks }: ProjectSetup,
  locale: Locale,
) {
  const own = account === "other" ? folder.trim() : null;
  const typed = model.trim();
  if (agent === "" || account === "" || own === "") return undefined;
  return {
    checker: {
      agent,
      model: typed === usual || typed === "" ? null : typed,
      effort: effort === usual ? null : effort,
    },
    claudeFolder: agent === "claude" ? own : null,
    codexFolder: agent === "codex" ? own : null,
    findsPlacesIn: finds === "byItself" ? locale : null,
    asks: asks === "byItself",
  };
}

function choicesIn(t: Translate) {
  return {
    agent: {
      label: t("setup.agent"),
      options: checkers.map((value) => ({ value, label: agentNames[value] })),
    },
    account: {
      label: t("setup.account"),
      options: [
        { value: "usual", label: t("setup.account.usual") },
        { value: "other", label: t("setup.account.other") },
      ],
    },
    model: {
      label: t("setup.model"),
      options: [
        { value: usual, label: t("setup.usual") },
        ...claudeModels.map((value) => ({ value, label: modelNames.get(value) ?? value })),
      ],
    },
    effort: {
      label: t("setup.effort"),
      options: [
        { value: usual, label: t("setup.usual") },
        ...efforts.map((value) => ({ value, label: t(`setup.effort.${value}`) })),
      ],
    },
    finds: {
      label: t("patterns.when"),
      options: [
        { value: "onlyMe", label: t("ask.when.onlyMe") },
        { value: "byItself", label: t("patterns.when.byItself") },
      ],
    },
    asks: {
      label: t("ask.when"),
      options: [
        { value: "onlyMe", label: t("ask.when.onlyMe") },
        { value: "byItself", label: t("ask.when.byItself") },
      ],
    },
  } as const;
}

export function useProjectSetup(
  { t, locale }: { t: Translate; locale: Locale },
  projectId: string,
) {
  const { data: projects } = useProjects();
  const { mutate, isPending, error } = useChangeProject(projectId);
  const isOff = useComputerWith(projectId)?.online === false;
  const project = projects?.find(({ id }) => id === projectId);
  if (!projects || !project) return undefined;
  const initial = setupOf(
    project,
    projects.filter(({ id }) => id !== projectId),
  );
  const isNew = project.checker === null;
  const key = JSON.stringify(initial);
  return {
    key,
    initial,
    isAsked: isNew && !isOff,
    title: t("setup.title", { project: project.name }),
    save: isNew ? t("setup.start") : t("setup.save"),
    choices: choicesIn(t),
    folderOf: (agent: Checker) => ({
      label: t(`setup.folder.${agent}`),
      placeholder: folderExamples[agent],
    }),
    canSave: (setup: ProjectSetup) =>
      changesFor(setup, locale) !== undefined && (isNew || JSON.stringify(setup) !== key),
    onSave: (setup: ProjectSetup) => {
      const changes = changesFor(setup, locale);
      if (changes) mutate(changes);
    },
    isSaving: isPending,
    error,
  };
}

export type ProjectSetupForm = NonNullable<ReturnType<typeof useProjectSetup>>;
