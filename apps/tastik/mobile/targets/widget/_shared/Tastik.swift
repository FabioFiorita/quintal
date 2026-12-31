import Foundation
import QuintalAppleKit

enum Tastik {
  /// Tastik Dev is a second app beside Tastik, with its own lists, session and links.
  private static let isDev =
    Bundle.main.bundleIdentifier?.hasPrefix("com.fabiofiorita.tastik.dev") == true
  static let appGroup =
    isDev ? "group.com.fabiofiorita.tastik.dev" : "group.com.fabiofiorita.tastik"
  static let scheme = isDev ? "tastik-dev" : "tastik"
  static let sessionKey = "tastik.session"

  /// Counts one use of the widget, or of an action Siri, Shortcuts and iPhone search run. It says
  /// only which of the two, never the list or the item.
  static func countUse(of shortcut: Shortcut) {
    UsageEvents.add("shortcut_used", ["via": shortcut.rawValue], appGroup: appGroup)
  }
}

enum Shortcut: String {
  case widget
  case siri
}
