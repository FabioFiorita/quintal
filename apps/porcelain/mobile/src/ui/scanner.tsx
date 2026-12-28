import { CameraView, useCameraPermissions } from "expo-camera";
import type { ReactNode } from "react";
import { Linking, View } from "react-native";
import { withUniwind } from "uniwind";
import { BottomRoom } from "./room.tsx";

const Camera = withUniwind(CameraView);

export function useCamera() {
  const [permission, request] = useCameraPermissions();
  const canAsk = permission?.canAskAgain !== false;
  return {
    allowed: permission?.granted === true,
    canAsk,
    ask: () => void (canAsk ? request() : Linking.openSettings()),
  };
}

export function Scanner({
  label,
  onCode,
  children,
}: {
  label: string;
  onCode: (code: string) => void;
  children: ReactNode;
}) {
  return (
    <View className="flex-1 bg-background">
      <View className="mx-4 mt-2 flex-1 overflow-hidden rounded-2xl border border-border bg-sunk">
        <Camera
          accessibilityLabel={label}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={({ data }) => onCode(data)}
          className="flex-1"
        />
      </View>
      <View className="min-h-28 justify-center gap-3 px-6 py-4">{children}</View>
      <BottomRoom />
    </View>
  );
}
