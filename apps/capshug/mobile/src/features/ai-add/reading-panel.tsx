import type { MedicineSource } from "@capshug/contracts";
import { ActivityIndicator, Image, View } from "react-native";
import { ScanLine, Text, useBeats, useLanguage, WaitingBar } from "../../ui/index.ts";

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

function Sentence({ text }: { text: string }) {
  return (
    <View className="overflow-hidden rounded-3xl border border-border bg-card px-5 py-8">
      <ScanLine />
      <Text variant="name" center lines={6}>
        {text}
      </Text>
    </View>
  );
}

export function ReadingPanel({ source, done }: { source: MedicineSource; done: boolean }) {
  const { t } = useLanguage();
  const steps = [t("aiAdd.readingName"), t("aiAdd.readingTimes"), t("aiAdd.readingCatalog")];
  const kind = "photo" in source ? "photo" : "text";
  const step = useBeats(steps.length - 1, expected[kind] / 2);
  const title = kind === "photo" ? t("aiAdd.readingPhoto") : t("aiAdd.readingSentence");
  return (
    <View className="gap-7 pt-4">
      {"photo" in source ? (
        <PhotoTaken photo={source.photo} scanning={!done} />
      ) : (
        <Sentence text={source.text} />
      )}
      <View className="gap-4" accessibilityLiveRegion="polite">
        <Text variant="heading" center>
          {title}
        </Text>
        <WaitingBar label={title} expected={expected[kind]} done={done} />
        <View className="flex-row items-center justify-center gap-2.5">
          <ActivityIndicator size="small" colorClassName="accent-selected" />
          <Text variant="quiet">{steps[step] ?? title}</Text>
        </View>
      </View>
    </View>
  );
}
