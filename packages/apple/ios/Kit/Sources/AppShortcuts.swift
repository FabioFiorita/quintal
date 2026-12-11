import Foundation

/// The app's App Shortcuts, which the module asks to read their parameters again, such as the
/// medicines Siri can name, after the app saves a new snapshot.
public protocol AppShortcutsRefresh: NSObject {
  static func refresh()
}
