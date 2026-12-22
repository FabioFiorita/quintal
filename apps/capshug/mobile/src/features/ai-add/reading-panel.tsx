import { Image, View } from "react-native";
import type { Photo } from "../../integrations/photo-picker/photos.ts";
import { ScanLine, useLanguage, WaitingPanel } from "../../ui/index.ts";

const expected = 6000;

export function PhotoTaken({ photo, scanning = false }: { photo: Photo; scanning?: boolean }) {
  return (
    <View
      aria-hidden
      className="h-80 w-60 self-center overflow-hidden rounded-3xl border border-border bg-muted"
    >
      <Image
        source={{ uri: `data:${photo.mimeType};base64,${photo.data}` }}
        resizeMode="cover"
        className="size-full"
      />
      {scanning ? <ScanLine /> : null}
    </View>
  );
}

export function ReadingPanel({ photo, done }: { photo: Photo; done: boolean }) {
  const { t } = useLanguage();
  return (
    <WaitingPanel
      title={t("aiAdd.readingPhoto")}
      steps={[t("aiAdd.readingName"), t("aiAdd.readingTimes"), t("aiAdd.readingCatalog")]}
      expected={expected}
      done={done}
    >
      <PhotoTaken photo={photo} scanning={!done} />
    </WaitingPanel>
  );
}
