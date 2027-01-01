import Foundation
import QuintalAppleKit

enum Tastik {
  private static let isPreview =
    Bundle.main.bundleIdentifier?.hasPrefix("com.fabiofiorita.tastik.preview") == true
  static let appGroup =
    isPreview ? "group.com.fabiofiorita.tastik.preview" : "group.com.fabiofiorita.tastik"
  static let scheme = isPreview ? "tastik-preview" : "tastik"
  static let sessionKey = "tastik.session"

  static func countUse(of shortcut: Shortcut) {
    UsageEvents.add("shortcut_used", ["via": shortcut.rawValue], appGroup: appGroup)
  }
}

enum Shortcut: String {
  case widget
  case siri
}
