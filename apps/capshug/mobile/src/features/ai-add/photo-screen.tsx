import { useIsOffline } from "@capshug/client";
import { useState } from "react";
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
import { isBlocked, ReadingStatus, useDraftReading } from "./reading.tsx";

export function PhotoScreen() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const { photos } = useIntegrations();
  const afterNotice = useAiNotice();
  const drafts = useDraftReading();
  const [picking, setPicking] = useState<PhotoSource>();

  async function pickPhoto(source: PhotoSource) {
    drafts.clear();
    setPicking(source);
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
    loading: drafts.reading && picking === "camera",
    onPress: () => void afterNotice(() => void pickPhoto("camera")),
  };
  const choosePhoto = {
    label: t("aiAdd.choosePhoto"),
    disabled: drafts.reading,
    loading: drafts.reading && picking === "library",
    onPress: () => void afterNotice(() => void pickPhoto("library")),
  };

  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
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
      <ReadingStatus
        reading={drafts.reading}
        shown={drafts.notice ?? drafts.problem?.message}
        problem={drafts.problem}
        onRetry={drafts.retry}
      />
    </ActionScreen>
  );
}
