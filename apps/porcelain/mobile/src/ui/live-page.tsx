import { useWhenReady } from "@quintal/ui/mobile";
import { useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { withUniwind } from "uniwind";
import { Skeleton } from "./skeleton.tsx";

const Page = withUniwind(WebView, { style: { fromClassName: "className" } });

const hear = `(() => {
  window.addEventListener("message", ({ data }) => {
    if (data && data.porcelain === "open") window.ReactNativeWebView.postMessage(JSON.stringify(data));
  });
})(); true;`;

const say = (message: unknown) =>
  `window.postMessage(${JSON.stringify(message).replaceAll("<", "\\u003c")}, "*"); true;`;

export function LivePage({
  src,
  title,
  loading,
  message,
  onMessage,
}: {
  src: string;
  title: string;
  loading: string;
  message: object;
  onMessage: (data: unknown) => void;
}) {
  const page = useRef<WebView>(null);
  const [shown, setShown] = useState(false);
  const written = say(message);
  useWhenReady(written, (script) => page.current?.injectJavaScript(script));
  return (
    <>
      <Page
        ref={page}
        source={{ uri: src }}
        accessibilityLabel={title}
        originWhitelist={["http://*", "https://*"]}
        injectedJavaScriptBeforeContentLoaded={hear}
        onLoadEnd={() => {
          page.current?.injectJavaScript(written);
          setShown(true);
        }}
        onMessage={({ nativeEvent }) => onMessage(parsed(nativeEvent.data))}
        onShouldStartLoadWithRequest={({ url }) => withoutHash(url) === withoutHash(src)}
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

const withoutHash = (url: string) => url.split("#")[0];

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
