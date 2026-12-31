import Foundation
import QuintalAppleKit

enum Tastik {
  /// Tastik Preview is a second app beside Tastik, with its own lists, session and links.
  private static let isPreview =
    Bundle.main.bundleIdentifier?.hasPrefix("com.fabiofiorita.tastik.preview") == true
  static let appGroup =
    isPreview ? "group.com.fabiofiorita.tastik.preview" : "group.com.fabiofiorita.tastik"
  static let scheme = isPreview ? "tastik-preview" : "tastik"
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
