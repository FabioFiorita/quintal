import Foundation
import os

/// The app's App Shortcuts, which the module asks to read their parameters again, such as the
/// medicines Siri can name, after the app saves a new snapshot.
public protocol AppShortcutsRefresh: NSObject {
  static func refresh()
}

/// The names the app last gave Siri, Shortcuts and iPhone search.
public enum AppShortcutNames {
  private static let given = OSAllocatedUnfairLock<Set<String>?>(initialState: nil)

  /// Whether iOS needs these names. It takes about 20 updates in a row from an app, then ignores
  /// most of them without an error, so asking only when a name changed leaves room for the one that
  /// matters most: signing out. True the first time after the app starts, in case iOS ignored the
  /// last one.
  public static func changed(to names: [String]) -> Bool {
    let names = Set(names)
    return given.withLock { given in
      defer { given = names }
      return given != names
    }
  }
}
