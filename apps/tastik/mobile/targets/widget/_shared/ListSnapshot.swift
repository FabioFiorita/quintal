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
  var total: Double?
  let readOnly: Bool
  var items: [WidgetItem]
}

struct ListSnapshot: Codable, Sendable {
  var lists: [WidgetList]
}

enum TastikLists {
  static let store = WidgetStore<ListSnapshot>(
    appGroup: Tastik.appGroup, sessionKey: Tastik.sessionKey, path: "api/widgets/lists")

  static func current(now: Date = .now) async -> [WidgetList] {
    guard let saved = store.saved() else { return [] }
    if !store.isFresh(at: now), let client = store.client(for: saved) {
      await store.refresh(with: client)
    }
    return store.saved()?.snapshot.lists ?? []
  }
}
