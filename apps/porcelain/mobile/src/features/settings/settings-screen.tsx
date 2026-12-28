import { useLiveUpdates, useMachine, useProjects } from "@porcelain/client";
import { themes, type MachineStatus, type Project } from "@porcelain/contracts";
import { useState } from "react";
import { changeLook, languages, useConnection, useLook } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { queries } from "../../machine.ts";
import {
  Button,
  ChoiceMarks,
  InfoRow,
  LinkRow,
  Rows,
  Scroll,
  Segments,
  View,
  Words,
} from "../../ui/index.ts";
import { SyncSheet } from "../projects/sync-sheet.tsx";
import { ForgetLink } from "./disconnect.tsx";

export function SettingsScreen() {
  return (
    <Scroll>
      <Projects />
      <Look />
      <Machine />
    </Scroll>
  );
}

function Projects() {
  const { t } = useLanguage();
  const { data: projects } = useProjects();
  if (!projects || projects.length === 0) return null;
  return (
    <View gap="small">
      <Rows title={t("settings.projects")}>
        {projects.map((project) => (
          <ProjectRow key={project.id} project={project} />
        ))}
      </Rows>
      <View pad="side">
        <Words size="small" tone="quiet">
          {t("settings.projects.body")}
        </Words>
      </View>
    </View>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <LinkRow
        label={project.name}
        value={t(project.syncMode === "local_only" ? "sync.local" : "sync.synced")}
        onPress={() => setOpen(true)}
      />
      <SyncSheet project={project} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Look() {
  const { t } = useLanguage();
  const look = useLook();
  const names = { system: t("phone.system"), en: "English", "pt-BR": "Português (Brasil)" };
  const themeNames = {
    system: t("phone.system"),
    light: t("theme.light"),
    dark: t("theme.dark"),
  };
  return (
    <View gap="regular">
      <View pad="side">
        <Words size="small" tone="quiet" heading>
          {t("settings.look")}
        </Words>
      </View>
      <Segments
        tall
        label={t("theme.choose")}
        value={look?.theme ?? "system"}
        onChange={(theme) => void changeLook({ theme })}
        options={themes.map((value) => ({ value, label: themeNames[value] }))}
      />
      <ChoiceMarks
        label={t("settings.language")}
        value={look?.language ?? "system"}
        onChange={(language) => void changeLook({ language })}
        options={languages.map((value) => ({ value, label: names[value] }))}
      />
      <View pad="side">
        <Words size="small" tone="quiet">
          {t("settings.look.body")}
        </Words>
      </View>
    </View>
  );
}

function Machine() {
  const { t } = useLanguage();
  const connection = useConnection();
  const { data: machine, isFetching, refetch } = useMachine();
  const lost = useLiveUpdates(queries) === "lost";
  const tool = ({ version, signedIn }: MachineStatus["tools"]["claude"]) => {
    if (version === null) return t("settings.tool.missing");
    return t(signedIn ? "settings.tool.ready" : "settings.tool.signedOut");
  };
  return (
    <View gap="regular">
      <Rows title={t("settings.machine")}>
        <InfoRow
          label={machine?.name ?? "Porcelain"}
          value={t(lost ? "connection.lost" : "machine.reads")}
        />
        <InfoRow label={t("settings.address")} detail={connection?.address} />
        {machine ? (
          <>
            <InfoRow label="Claude Code" value={tool(machine.tools.claude)} />
            <InfoRow label="Codex" value={tool(machine.tools.codex)} />
          </>
        ) : null}
      </Rows>
      <Button
        kind="secondary"
        label={t("settings.checkAgain")}
        loading={isFetching}
        onPress={() => void refetch()}
      />
      <ForgetLink />
    </View>
  );
}
