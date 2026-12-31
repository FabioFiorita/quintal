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
import { SettingsBlock, SettingsSection } from "@quintal/ui/web";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Notice } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";

export function OldReviews() {
  const { t } = useLanguage();
  return (
    <SettingsSection title={t("settings.old")} note={t("settings.old.body")}>
      <Loaded query={useReviewSettings()}>{(settings) => <Choices settings={settings} />}</Loaded>
    </SettingsSection>
  );
}

function Choices({ settings }: { settings: ReviewSettings }) {
  const { t } = useLanguage();
  const save = useSaveSettings();
  const { archiveAfterDays, deleteAfterDays } = settings;
  return (
    <>
      <After
        title={t("settings.archiveAfter")}
        body={t("settings.archiveAfter.body")}
        days={archiveAfterDays}
        choices={archiveChoices}
        onChange={(days) => save.mutate({ ...settings, archiveAfterDays: days })}
      />
      <After
        title={t("settings.deleteAfter")}
        body={t("settings.deleteAfter.body")}
        days={deleteAfterDays}
        choices={deleteChoices}
        onChange={(days) => save.mutate({ ...settings, deleteAfterDays: days })}
      />
      {save.error ? (
        <SettingsBlock>
          <Notice className="w-full">
            <Failure error={save.error} />
          </Notice>
        </SettingsBlock>
      ) : null}
    </>
  );
}

function After({
  title,
  body,
  days,
  choices,
  onChange,
}: {
  title: string;
  body: string;
  days: number | null;
  choices: readonly DaysChoice[];
  onChange: (days: number | null) => void;
}) {
  const { t } = useLanguage();
  return (
    <SettingsBlock>
      <div className="grid gap-0.5">
        <h3 className="font-medium">{title}</h3>
        <p className="text-sm text-pretty text-muted-foreground">{body}</p>
      </div>
      <Segments
        label={title}
        value={String(days)}
        onChange={(next) => onChange(daysOf(next))}
        options={choices.map((choice) => ({ value: String(choice), label: t(daysWords(choice)) }))}
        className="max-w-full"
      />
    </SettingsBlock>
  );
}
