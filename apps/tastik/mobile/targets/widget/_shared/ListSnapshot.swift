import Foundation
import QuintalAppleKit

enum Stage: String, Codable, CaseIterable, Sendable {
  case todo
  case doing
  case done

  var next: Stage? {
    switch self {
    case .todo: .doing
    case .doing: .done
    case .done: nil
    }
  }
}

struct WidgetItem: Codable, Hashable, Identifiable, Sendable {
  enum Kind: String, Codable, Sendable {
    case simple
    case stepper
    case calculator
    case kanban
  }

  let id: String
  let name: String
  let kind: Kind
  var done: Bool?
  var count: Double?
  var step: Double?
  var amount: Double?
  var stage: Stage?
  /// Only in the list's own answer, not in the snapshot.
  var version: Int?

  var isDone: Bool { stage.map { $0 == .done } ?? (done ?? false) }
}

struct WidgetList: Codable, Hashable, Identifiable, Sendable {
  let id: String
  let name: String
  let icon: String
  let color: String
  let hideCheckboxes: Bool
  let itemCount: Int
  var doneCount: Int
  /// What the unticked amounts add up to, when the list shows its total.
  var total: Double?
  let readOnly: Bool
  /// The first items the app shows, in the person's order.
  var items: [WidgetItem]
}

/// What the server sends at api/widgets/lists: the person's lists, the one changed last first.
struct ListSnapshot: Codable, Sendable {
  var lists: [WidgetList]
}

enum TastikLists {
  static let store = WidgetStore<ListSnapshot>(
    appGroup: Tastik.appGroup, sessionKey: Tastik.sessionKey, path: "api/widgets/lists")

  /// The lists to choose from, read again first when the saved ones are old.
  static func current(now: Date = .now) async -> [WidgetList] {
    guard let saved = store.saved() else { return [] }
    if !store.isFresh(at: now), let client = store.client(for: saved) {
      await store.refresh(with: client)
    }
    return store.saved()?.snapshot.lists ?? []
  }
}
