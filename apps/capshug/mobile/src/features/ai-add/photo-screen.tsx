import { useIsOffline } from "@capshug/client";
import { View } from "react-native";
import type { PhotoSource } from "../../integrations/photo-picker/photos.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  Button,
  MainAction,
  OfflineNote,
  SecondaryAction,
  useLanguage,
} from "../../ui/index.ts";
import { useAiNotice } from "./notice.ts";
import { PhotoGuide } from "./photo-guide.tsx";
import { PhotoTaken, ReadingPanel } from "./reading-panel.tsx";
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
    onPress: () => void afterNotice(() => void pickPhoto("camera")),
  };
  const choosePhoto = {
    label: t("aiAdd.choosePhoto"),
    onPress: () => void afterNotice(() => void pickPhoto("library")),
  };

  const { source } = drafts;
  if (drafts.showsReading && source !== undefined) {
    return (
      <ActionScreen>
        <ReadingPanel source={source} done={drafts.done} />
      </ActionScreen>
    );
  }
  const shown = drafts.notice ?? drafts.problem?.message;

  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      {shown !== undefined && source !== undefined && "photo" in source ? (
        <PhotoTaken photo={source.photo} />
      ) : (
        <PhotoGuide />
      )}
      {isBlocked(drafts.problem) ? (
        <View className="gap-3">
          <Button kind="secondary" {...takePhoto} />
          <Button kind="secondary" {...choosePhoto} />
        </View>
      ) : (
        <>
          <MainAction {...takePhoto} />
          <SecondaryAction {...choosePhoto} />
        </>
      )}
      <ReadingStatus shown={shown} problem={drafts.problem} onRetry={drafts.retry} />
    </ActionScreen>
  );
}
