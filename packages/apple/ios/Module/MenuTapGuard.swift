import ExpoModulesCore
import SwiftUI

final class MenuTapGuardProps: ExpoSwiftUI.ViewProps {}

struct MenuTapGuard: ExpoSwiftUI.View, ExpoSwiftUI.WithHostingView {
  @ObservedObject var props: MenuTapGuardProps

  var body: some View {
    EmptyView()
  }
}
