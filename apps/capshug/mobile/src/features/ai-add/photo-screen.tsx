import { useIsOffline } from "@capshug/client";
import { View } from "react-native";
import type { PhotoSource } from "../../integrations/photo-picker/photos.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, Button, MainAction, OfflineNote, useLanguage } from "../../ui/index.ts";
import { useAiNotice } from "./notice.ts";
import { isBlocked, ReadingStatus, useDraftReading } from "./reading.tsx";

export function PhotoScreen() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const { photos } = useIntegrations();
  const afterNotice = useAiNotice();
  const drafts = useDraftReading();

  async function pickPhoto(source: PhotoSource) {
    drafts.clear();
    try {
      const picked = await photos.pick(source);
      if ("photo" in picked) drafts.read({ photo: picked.photo }, "photo");
      else if ("denied" in picked) drafts.setNotice(t("aiAdd.cameraDenied"));
      else if ("unusable" in picked) drafts.setNotice(t("aiAdd.photoUnusable"));
    } catch {
      drafts.setNotice(t("app.unexpectedError"));
    }
  }

  const takePhoto = {
    label: t("aiAdd.takePhoto"),
    disabled: drafts.reading,
    onPress: () => void afterNotice(() => void pickPhoto("camera")),
  };

  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      <View className="gap-3">
        {isBlocked(drafts.problem) ? (
          <Button kind="secondary" {...takePhoto} />
        ) : (
          <MainAction {...takePhoto} />
        )}
        <Button
          kind="secondary"
          label={t("aiAdd.choosePhoto")}
          disabled={drafts.reading}
          onPress={() => void afterNotice(() => void pickPhoto("library"))}
        />
      </View>
      <ReadingStatus
        reading={drafts.reading}
        shown={drafts.notice ?? drafts.problem?.message}
        problem={drafts.problem}
        onRetry={drafts.retry}
      />
    </ActionScreen>
  );
}
