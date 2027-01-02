import {
  failureWords,
  type ProjectSetup,
  type ProjectSetupForm,
  useProjectSetup,
} from "@porcelain/client";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { Card, Choice, MainAction, Text, TextField, useLanguage } from "../ui/index.ts";

export function SetupCard({ projectId }: { projectId: string }) {
  const language = useLanguage();
  const { t } = language;
  const setup = useProjectSetup(language, projectId);
  if (!setup?.isAsked) return null;
  return (
    <Card>
      <View className="gap-5">
        <View className="gap-1">
          <Text variant="heading">{setup.title}</Text>
          <Text variant="quiet">{t("setup.body")}</Text>
        </View>
        <SetupForm key={setup.key} setup={setup} />
        <Text variant="quiet">{t("setup.later")}</Text>
      </View>
    </Card>
  );
}

export function SetupForm({ setup }: { setup: ProjectSetupForm }) {
  const { t } = useLanguage();
  const [chosen, setChosen] = useState(setup.initial);
  const { choices, error } = setup;
  const { agent, account, folder, model, effort, finds, asks } = chosen;
  const change = (changes: Partial<ProjectSetup>) => setChosen({ ...chosen, ...changes });
  const { word, detail = "" } = failureWords(error);
  return (
    <>
      <Part title={choices.agent.label}>
        <Choice
          {...choices.agent}
          value={agent}
          onChange={(next) => {
            if (next !== agent) change({ agent: next, folder: "", model: "usual" });
          }}
        />
      </Part>
      <Part title={choices.account.label} note={t("setup.account.body")}>
        <Choice
          {...choices.account}
          value={account}
          onChange={(next) => change({ account: next })}
        />
      </Part>
      {account === "other" && agent !== "" ? (
        <TextField
          keyboard="url"
          value={folder}
          onChange={(next) => change({ folder: next })}
          {...setup.folderOf(agent)}
        />
      ) : null}
      {agent === "codex" ? (
        <TextField
          keyboard="url"
          label={choices.model.label}
          placeholder={t("setup.usual")}
          value={model === "usual" ? "" : model}
          onChange={(next) => change({ model: next === "" ? "usual" : next })}
        />
      ) : (
        <Part title={choices.model.label}>
          <Choice {...choices.model} value={model} onChange={(next) => change({ model: next })} />
        </Part>
      )}
      <Part title={choices.effort.label}>
        <Choice {...choices.effort} value={effort} onChange={(next) => change({ effort: next })} />
      </Part>
      <Part title={choices.finds.label} note={t(`patterns.when.${finds}.body`)}>
        <Choice {...choices.finds} value={finds} onChange={(next) => change({ finds: next })} />
      </Part>
      <Part title={choices.asks.label} note={t(`ask.when.${asks}.body`)}>
        <Choice {...choices.asks} value={asks} onChange={(next) => change({ asks: next })} />
      </Part>
      <MainAction
        label={setup.save}
        problem={error ? `${t(word)} ${detail}`.trim() : undefined}
        disabled={!setup.canSave(chosen)}
        loading={setup.isSaving}
        onPress={() => setup.onSave(chosen)}
      />
    </>
  );
}

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text variant="section">{title}</Text>
      {children}
      {note ? <Text variant="quiet">{note}</Text> : null}
    </View>
  );
}
