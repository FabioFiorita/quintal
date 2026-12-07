import { Linking, Modal, View } from "react-native";
import { ErrorState } from "./error-state.tsx";

const stayOpen = () => undefined;

export function UpdateRequired({
  visible,
  title,
  detail,
  actionLabel,
  appStoreUrl,
}: {
  visible: boolean;
  title: string;
  detail: string;
  actionLabel: string;
  appStoreUrl: string;
}) {
  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={stayOpen}
    >
      <View accessibilityViewIsModal className="flex-1 bg-background">
        <ErrorState
          title={title}
          detail={detail}
          retryLabel={actionLabel}
          onRetry={() => void Linking.openURL(appStoreUrl)}
        />
      </View>
    </Modal>
  );
}
