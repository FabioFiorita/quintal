import type { ReactNode } from "react";
import { Alert, Linking, Modal, View } from "react-native";
import { ErrorState } from "./error-state.tsx";

const stayOpen = () => undefined;

export function UpdateRequired({
  visible,
  title,
  detail,
  actionLabel,
  appStoreUrl,
  cannotOpen,
  actions,
  replacement,
}: {
  visible: boolean;
  title: string;
  detail: string;
  actionLabel: string;
  appStoreUrl: string;
  cannotOpen: string;
  actions?: ReactNode;
  replacement?: ReactNode;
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
        {replacement ?? (
          <ErrorState
            title={title}
            detail={detail}
            action={{
              label: actionLabel,
              onPress: () => void Linking.openURL(appStoreUrl).catch(() => Alert.alert(cannotOpen)),
            }}
          >
            {actions}
          </ErrorState>
        )}
      </View>
    </Modal>
  );
}
