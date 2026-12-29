import { Button, Text, useWhenReady } from "@quintal/ui/mobile";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useRef, useState } from "react";
import { View } from "react-native";
import { ScopedVariables, withUniwind } from "uniwind";

const Stage = withUniwind(VideoView);

export function Player({
  src,
  label,
  words,
  playFrom,
  onAction,
  onRetry,
}: {
  src: string;
  label: string;
  words: { readonly failed: string; readonly retry: string; readonly action: string };
  playFrom?: { readonly asked: string; readonly seconds: number } | undefined;
  onAction: (seconds: number) => void;
  onRetry: () => void;
}) {
  const loaded = useRef(src);
  const [first] = useState(src);
  const player = useVideoPlayer(first);
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const { videoTrack } = useEvent(player, "videoTrackChange", { videoTrack: player.videoTrack });
  const { width, height } = videoTrack?.size ?? { width: 16, height: 10 };
  useWhenReady(src, (other) => {
    if (loaded.current === other) return;
    loaded.current = other;
    const { currentTime, playing } = player;
    void player.replaceAsync(other).then(() => {
      player.seekBy(currentTime);
      if (playing) player.play();
    });
  });
  useWhenReady(status === "readyToPlay" ? playFrom?.asked : undefined, () => {
    player.seekBy((playFrom?.seconds ?? 0) - player.currentTime);
    player.play();
  });
  return (
    <View className="gap-3">
      <ScopedVariables variables={{ "--ratio": width / height || 16 / 10 }}>
        <View className="max-h-[460px] w-full overflow-hidden rounded-xl border border-border bg-muted aspect-[var(--ratio)]">
          <Stage
            player={player}
            accessibilityLabel={label}
            surfaceType="textureView"
            buttonOptions={{ showNext: false, showPrevious: false }}
            className="flex-1"
          />
          {status === "error" ? (
            <View className="absolute inset-0 items-center justify-center gap-3 bg-muted px-6">
              <Text center>{words.failed}</Text>
              <Button kind="secondary" size="compact" label={words.retry} onPress={onRetry} />
            </View>
          ) : null}
        </View>
      </ScopedVariables>
      <Button
        kind="secondary"
        label={words.action}
        onPress={() => {
          player.pause();
          onAction(player.currentTime);
        }}
      />
    </View>
  );
}
