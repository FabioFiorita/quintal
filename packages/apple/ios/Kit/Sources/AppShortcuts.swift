import Foundation
import os

public protocol AppShortcutsRefresh: NSObject {
  static func refresh()
}

public enum AppShortcutNames {
  private static let given = OSAllocatedUnfairLock<Set<String>?>(initialState: nil)

  public static func changed(to names: [String]) -> Bool {
    let names = Set(names)
    return given.withLock { given in
      defer { given = names }
      return given != names
    }
  }
}
