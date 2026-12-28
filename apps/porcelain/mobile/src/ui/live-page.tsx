import { useWhenReady } from "@quintal/ui/mobile";
import { useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { withUniwind } from "uniwind";
import { shellPage, tellScript } from "./explainer-shell.ts";
import { Skeleton } from "./skeleton.tsx";

const Page = withUniwind(WebView, { style: { fromClassName: "className" } });

export function LivePage({
  folder,
  page,
  title,
  loading,
  message,
  onMessage,
}: {
  folder: string;
  page: string;
  title: string;
  loading: string;
  message: object;
  onMessage: (data: unknown) => void;
}) {
  const view = useRef<WebView>(null);
  const [shown, setShown] = useState(false);
  const script = tellScript(message);
  useWhenReady(script, (told) => view.current?.injectJavaScript(told));
  return (
    <>
      <Page
        ref={view}
        source={{ html: shellPage(page), baseUrl: folder }}
        accessibilityLabel={title}
        originWhitelist={["*"]}
        onLoadEnd={() => {
          view.current?.injectJavaScript(script);
          setShown(true);
        }}
        onMessage={({ nativeEvent }) => onMessage(parsed(nativeEvent.data))}
        onShouldStartLoadWithRequest={({ url }) => url.startsWith(folder)}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        incognito
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        className="flex-1 bg-paper"
        containerStyle={{ flex: 1 }}
      />
      {shown ? null : (
        <View className="absolute inset-0 bg-paper">
          <Skeleton label={loading} />
        </View>
      )}
    </>
  );
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
