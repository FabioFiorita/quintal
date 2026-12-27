import Foundation
import QuintalAppleKit

enum Tastik {
  static let appGroup = "group.com.fabiofiorita.tastik"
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
