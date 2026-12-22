import type { MedicineSource } from "@capshug/contracts";
import { Image, View } from "react-native";
import { ScanLine, SentenceBeingRead, useLanguage, WaitingPanel } from "../../ui/index.ts";

const expected = { photo: 6000, text: 4000 };

export function PhotoTaken({
  photo,
  scanning = false,
}: {
  photo: Extract<MedicineSource, { photo: unknown }>["photo"];
  scanning?: boolean;
}) {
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

export function ReadingPanel({ source, done }: { source: MedicineSource; done: boolean }) {
  const { t } = useLanguage();
  const photo = "photo" in source;
  return (
    <WaitingPanel
      title={photo ? t("aiAdd.readingPhoto") : t("aiAdd.readingSentence")}
      steps={[t("aiAdd.readingName"), t("aiAdd.readingTimes"), t("aiAdd.readingCatalog")]}
      expected={photo ? expected.photo : expected.text}
      done={done}
    >
      {photo ? (
        <PhotoTaken photo={source.photo} scanning={!done} />
      ) : (
        <SentenceBeingRead text={source.text} />
      )}
    </WaitingPanel>
  );
}
