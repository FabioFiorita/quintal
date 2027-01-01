import Foundation
import QuintalAppleKit

struct ItemChange: Codable, Hashable, Sendable {
  var done: Bool?
  var count: Double?
  var stage: Stage?

  func after(_ earlier: ItemChange) -> ItemChange {
    ItemChange(
      done: done ?? earlier.done, count: count ?? earlier.count, stage: stage ?? earlier.stage)
  }
}

struct WaitingChange: Codable, Hashable, Sendable {
  let listId: String
  let itemId: String
  var change: ItemChange
}

enum WaitingChanges {
  private static let file = AppGroupFile("widget-waiting.json", appGroup: Tastik.appGroup)

  static func read() -> [WaitingChange] {
    guard let data = file.read() else { return [] }
    return (try? JSONDecoder().decode([WaitingChange].self, from: data)) ?? []
  }

  static func write(_ changes: [WaitingChange]) {
    guard !changes.isEmpty, let data = try? JSONEncoder().encode(changes) else {
      file.remove()
      return
    }
    file.write(data)
  }
}

extension Array where Element == WaitingChange {
  mutating func add(_ new: WaitingChange) {
    if let index = firstIndex(where: { $0.itemId == new.itemId }) {
      self[index].change = new.change.after(self[index].change)
    } else {
      append(new)
    }
  }
}

extension ListSnapshot {
  func applying(_ changes: [WaitingChange]) -> ListSnapshot {
    var changed = self
    for waiting in changes {
      guard let list = changed.lists.firstIndex(where: { $0.id == waiting.listId }) else { continue }
      changed.lists[list].apply(waiting.change, to: waiting.itemId)
    }
    return changed
  }
}

extension WidgetList {
  fileprivate mutating func apply(_ change: ItemChange, to itemId: String) {
    guard let index = items.firstIndex(where: { $0.id == itemId }) else { return }
    let wasDone = items[index].isDone
    items[index].done = change.done ?? items[index].done
    items[index].count = change.count ?? items[index].count
    items[index].stage = change.stage ?? items[index].stage
    guard items[index].isDone != wasDone else { return }
    doneCount += wasDone ? -1 : 1
    if let amount = items[index].amount, let total {
      self.total = total + (wasDone ? amount : -amount)
    }
  }
}

actor ListChanges {
  static let shared = ListChanges()
  private static let patience: TimeInterval = 3
  private var sending = false
  private var gaveUpAt: Date?

  static func shown() -> ListSnapshot? {
    TastikLists.store.saved()?.snapshot.applying(WaitingChanges.read())
  }

  func make(_ action: ItemAction, listId: String, itemId: String) async {
    guard let saved = TastikLists.store.saved(), var client = TastikLists.store.client(for: saved),
      let list = Self.shown()?.lists.first(where: { $0.id == listId }), !list.readOnly,
      let item = list.items.first(where: { $0.id == itemId }),
      let change = action.change(of: item)
    else { return }
    var waiting = WaitingChanges.read()
    waiting.add(WaitingChange(listId: listId, itemId: itemId, change: change))
    WaitingChanges.write(waiting)
    Tastik.countUse(of: .widget)
    client.timeout = Self.patience
    if await sendWaiting(with: client) { await TastikLists.store.refresh(with: client) }
  }

  func refreshIfOld(now: Date) async {
    guard let saved = TastikLists.store.saved() else {
      WaitingChanges.write([])
      return
    }
    if let gaveUpAt, now.timeIntervalSince(gaveUpAt) < Self.patience { return }
    guard let client = TastikLists.store.client(for: saved) else { return }
    let sent = await sendWaiting(with: client)
    if sent || !TastikLists.store.isFresh(at: now) {
      await TastikLists.store.refresh(with: client)
    }
  }

  private func sendWaiting(with client: ActionClient) async -> Bool {
    guard !sending else { return false }
    sending = true
    defer { sending = false }
    var answered = false
    while let next = WaitingChanges.read().first {
      let path = "api/lists/\(next.listId)/items/\(next.itemId)"
      switch await client.send("PATCH", path, body: next.change) {
      case .done:
        if let saved = TastikLists.store.saved() {
          TastikLists.store.write(saved.snapshot.applying([next]), server: client.server)
        }
      case .refused(status: 401, code: _):
        TastikLists.store.signOut()
        WaitingChanges.write([])
        return false
      case .refused(status: 429, code: _), .refused(status: 500..., code: _), .offline, .failed:
        gaveUpAt = .now
        return answered
      case .refused:
        break
      }
      answered = true
      WaitingChanges.write(WaitingChanges.read().filter { $0 != next })
    }
    return answered
  }
}
