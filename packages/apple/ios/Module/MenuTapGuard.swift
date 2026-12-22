import ExpoModulesCore
import SwiftUI

final class MenuTapGuardProps: ExpoSwiftUI.ViewProps {}

/// Keeps the tap that closes a system menu from also pressing what is under it (react-native#58983).
///
/// Expo's own guard for that bug covers only a window that shows one of its SwiftUI views, so this is
/// an empty one. Remove it once React Native stops pressing through menus.
struct MenuTapGuard: ExpoSwiftUI.View, ExpoSwiftUI.WithHostingView {
  @ObservedObject var props: MenuTapGuardProps

  var body: some View {
    EmptyView()
  }
}
