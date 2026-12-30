import {
  archiveChoices,
  daysOf,
  daysWords,
  deleteChoices,
  useReviewSettings,
  useSaveSettings,
  type DaysChoice,
} from "@porcelain/client";
import type { ReviewSettings } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Choice } from "../../ui/index.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { Titled } from "./titled.tsx";

export const OldReviews = () => (
  <Loaded query={useReviewSettings()}>{(settings) => <Choices settings={settings} />}</Loaded>
);

function Choices({ settings }: { settings: ReviewSettings }) {
  const { t } = useLanguage();
  const save = useSaveSettings();
  const { archiveAfterDays, deleteAfterDays } = settings;
  const after = (choices: readonly DaysChoice[]) =>
    choices.map((choice) => ({ value: String(choice), label: t(daysWords(choice)) }));
  return (
    <>
      <Titled title={t("settings.archiveAfter")} note={t("settings.archiveAfter.body")}>
        <Choice
          label={t("settings.archiveAfter")}
          value={String(archiveAfterDays)}
          onChange={(next) => save.mutate({ ...settings, archiveAfterDays: daysOf(next) })}
          options={after(archiveChoices)}
        />
      </Titled>
      <Titled title={t("settings.deleteAfter")} note={t("settings.deleteAfter.body")}>
        <Choice
          label={t("settings.deleteAfter")}
          value={String(deleteAfterDays)}
          onChange={(next) => save.mutate({ ...settings, deleteAfterDays: daysOf(next) })}
          options={after(deleteChoices)}
        />
      </Titled>
      {save.error ? <Failure error={save.error} /> : null}
    </>
  );
}
