import { clock, type ChangeSide } from "@porcelain/contracts/rules";
import { Button, IconButton, Pill, Text, useThemeColors, useWhenReady } from "@quintal/ui/mobile";
import { useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { ScopedVariables, withUniwind } from "uniwind";
import { orderScript, playerPage, type PlayerOrder, type PlayerState } from "./player-page.ts";
import { Scrubber } from "./scrubber.tsx";

const Stage = withUniwind(WebView, { style: { fromClassName: "className" } });

export interface Recording {
  readonly src: string;
  readonly poster: string | undefined;
}

export interface PlayerWords {
  readonly play: string;
  readonly pause: string;
  readonly position: string;
  readonly speed: string;
  readonly failed: string;
  readonly retry: string;
  readonly action: string;
}

const waiting: PlayerState = { time: 0, length: 0, playing: false, ratio: 0, failed: [] };

export function Player({
  address,
  recordings,
  shown,
  label,
  words,
  playFrom,
  onAction,
  onRetry,
}: {
  address: string;
  recordings: Partial<Record<ChangeSide, Recording>>;
  shown: ChangeSide;
  label: string;
  words: PlayerWords;
  playFrom?: { readonly asked: string; readonly seconds: number } | undefined;
  onAction: (seconds: number) => void;
  onRetry: () => void;
}) {
  const stage = useRef<WebView>(null);
  const [state, setState] = useState(waiting);
  const [rate, setRate] = useState(1);
  const [muted] = useThemeColors(["--color-muted"]);
  const [html] = useState(() => playerPage(recordings, shown, muted ?? "transparent"));
  const order = (given: PlayerOrder) => stage.current?.injectJavaScript(orderScript(given));
  useWhenReady(shown, (side) => order({ show: side }));
  const { time, length, playing, ratio, failed } = state;
  useWhenReady(length > 0 ? playFrom?.asked : undefined, () => {
    order({ seek: playFrom?.seconds ?? 0 });
    order({ play: true });
  });
  return (
    <View className="gap-1">
      <ScopedVariables variables={{ "--ratio": ratio || 16 / 10 }}>
        <View className="max-h-[460px] w-full overflow-hidden rounded-xl border border-border bg-muted aspect-[var(--ratio)]">
          <Stage
            ref={stage}
            source={{ html, baseUrl: address }}
            accessibilityLabel={label}
            originWhitelist={["*"]}
            scrollEnabled={false}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            setSupportMultipleWindows={false}
            onMessage={({ nativeEvent }) => setState(JSON.parse(nativeEvent.data) as PlayerState)}
            onLoadEnd={() => order({ show: shown })}
            className="flex-1 bg-muted"
          />
          {failed.includes(shown) ? (
            <View className="absolute inset-0 items-center justify-center gap-3 bg-muted px-6">
              <Text center>{words.failed}</Text>
              <Button kind="secondary" size="compact" label={words.retry} onPress={onRetry} />
            </View>
          ) : null}
        </View>
      </ScopedVariables>
      <View className="flex-row items-center gap-2">
        <IconButton
          icon={playing ? "pause" : "play"}
          label={playing ? words.pause : words.play}
          disabled={length === 0}
          onPress={() => order({ play: !playing })}
        />
        <Scrubber
          label={words.position}
          value={time}
          most={length}
          text={`${clock(time)} / ${clock(length)}`}
          onChange={(to) => order({ seek: to })}
        />
        <Text variant="quiet">{`${clock(time)} / ${clock(length)}`}</Text>
        <Pill
          label={`${rate}×`}
          accessibilityLabel={`${words.speed}: ${rate}×`}
          onPress={() => {
            const next = rate === 1 ? 2 : 1;
            setRate(next);
            order({ rate: next });
          }}
        />
      </View>
      <Button
        kind="secondary"
        label={words.action}
        onPress={() => {
          order({ play: false });
          onAction(time);
        }}
      />
    </View>
  );
}
