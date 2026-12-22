import { requireNativeView } from "expo";
import { Platform } from "react-native";

export const MenuTapGuard =
  Platform.OS === "ios" ? requireNativeView<object>("QuintalApple", "MenuTapGuard") : () => null;
