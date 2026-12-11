import Foundation
import QuintalAppleKit
import WidgetKit

struct WidgetDose: Codable, Hashable, Sendable {
  let id: String
  let version: Int
  let medicineId: String
  let name: String
  let localDue: String
  let dueAt: Date
  let missedAt: Date?
}

struct WidgetSnapshot: Codable, Sendable {
  let timeZone: String?
  let doses: [WidgetDose]
  let subscriptionRequired: Bool
}

enum TakeProblem: String, Codable, Sendable {
  case subscribe
  case offline
  case failed
}

struct NotedProblem: Codable, Sendable {
  let problem: TakeProblem
  let doseId: String
}

struct NextMedicineEntry: TimelineEntry {
  enum State {
    case signedOut
    case nothingToTake
    case doses(OpenDoses)
  }

  let date: Date
  let state: State
}

/// The doses still open at one moment of the timeline, earliest first, never empty.
struct OpenDoses {
  let doses: [WidgetDose]
  let calendar: Calendar
  let day: Date
  let problem: TakeProblem?
  let problemDoseId: String?

  var next: WidgetDose { doses[0] }
  /// The doses due at the same time as the next one: the ones Take is for.
  var dueNext: [WidgetDose] { doses.filter { $0.dueAt == next.dueAt } }
  var timeZone: TimeZone { calendar.timeZone }
  var canTake: Bool { problem != .subscribe }

  func isTomorrow(_ dose: WidgetDose) -> Bool {
    calendar.startOfDay(for: dose.dueAt) > day
  }
}

enum NextMedicine {
  static let kind = "ItsMedTimeNextMedication"
  private static let problemFile = AppGroupFile(widgetProblemFile, appGroup: Capshug.appGroup)
  private static let freshFor: TimeInterval = 15 * 60

  static func saved() -> SavedSnapshot<WidgetSnapshot>? {
    SnapshotShelf.read(WidgetSnapshot.self, appGroup: Capshug.appGroup)
  }

  static func client(for saved: SavedSnapshot<WidgetSnapshot>) -> ActionClient? {
    ActionClient(server: saved.server, sessionKey: Capshug.sessionKey, appGroup: Capshug.appGroup)
  }

  static func entries(from now: Date) -> [NextMedicineEntry] {
    guard let saved = saved() else { return [NextMedicineEntry(date: now, state: .signedOut)] }
    let snapshot = saved.snapshot
    let timeZone = snapshot.timeZone.flatMap(TimeZone.init(identifier:)) ?? .current
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = timeZone
    let noted = notedProblem()
    let midnight = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now))
    let changes = snapshot.doses.compactMap(\.missedAt) + [midnight].compactMap { $0 }
    let dates = [now] + Set(changes.filter { $0 > now }).sorted().prefix(48)
    return dates.map { date in
      NextMedicineEntry(
        date: date,
        state: state(of: snapshot, at: date, calendar: calendar, noted: noted))
    }
  }

  private static func state(
    of snapshot: WidgetSnapshot, at date: Date, calendar: Calendar, noted: NotedProblem?
  ) -> NextMedicineEntry.State {
    let open = snapshot.doses.filter { dose in dose.missedAt.map { $0 > date } ?? true }
    guard !open.isEmpty else { return .nothingToTake }
    let notedOpen = noted.flatMap { noted in open.contains { $0.id == noted.doseId } ? noted : nil }
    // A lapsed plan shows the subscribe sentence from the start; a refused Take is the fallback.
    return .doses(
      OpenDoses(
        doses: open,
        calendar: calendar,
        day: calendar.startOfDay(for: date),
        problem: snapshot.subscriptionRequired ? .subscribe : notedOpen?.problem,
        problemDoseId: snapshot.subscriptionRequired ? nil : notedOpen?.doseId))
  }

  static func refreshIfOld(now: Date) async {
    guard let saved = saved(), let client = client(for: saved) else { return }
    if let writtenAt = SnapshotShelf.modifiedAt(appGroup: Capshug.appGroup),
      now.timeIntervalSince(writtenAt) < freshFor
    {
      return
    }
    _ = await refresh(with: client)
  }

  @discardableResult
  static func refresh(with client: ActionClient) async -> Bool {
    switch await client.send("GET", "api/widgets/snapshot") {
    case let .done(data):
      guard (try? ServerJSON.decoder.decode(WidgetSnapshot.self, from: data)) != nil else {
        return false
      }
      SnapshotShelf.write(snapshot: data, server: client.server, appGroup: Capshug.appGroup)
      return true
    case .refused(status: 401, code: _):
      signOut()
      return true
    default:
      return false
    }
  }

  static func take(doses: [AlarmDose]) async {
    guard let first = doses.first else { return }
    guard let saved = saved(), let client = client(for: saved) else {
      signOut()
      return
    }
    let body = try? JSONSerialization.data(withJSONObject: [
      "doses": doses.map { ["id": $0.id, "version": $0.version] }
    ])
    switch await client.send("POST", "api/doses/take", json: body) {
    case .done:
      problemFile.remove()
      if await refresh(with: client) { return }
      let taken = Set(doses.map(\.id))
      let left = WidgetSnapshot(
        timeZone: saved.snapshot.timeZone,
        doses: saved.snapshot.doses.filter { !taken.contains($0.id) },
        subscriptionRequired: false)
      if let data = try? ServerJSON.encoder.encode(left) {
        SnapshotShelf.write(snapshot: data, server: client.server, appGroup: Capshug.appGroup)
      }
    case .refused(status: 409, code: _):
      if await refresh(with: client) {
        problemFile.remove()
        return
      }
      record(.failed, doseId: first.id)
    case .refused(status: 401, code: _):
      signOut()
    case .refused(status: 402, code: _):
      record(.subscribe, doseId: first.id)
    case .offline:
      record(.offline, doseId: first.id)
    case .refused, .failed:
      record(.failed, doseId: first.id)
    }
  }

  private static func signOut() {
    SnapshotShelf.remove(appGroup: Capshug.appGroup)
    problemFile.remove()
  }

  private static func record(_ problem: TakeProblem, doseId: String) {
    guard let data = try? JSONEncoder().encode(NotedProblem(problem: problem, doseId: doseId))
    else { return }
    problemFile.write(data)
  }

  private static func notedProblem() -> NotedProblem? {
    guard let data = problemFile.read() else { return nil }
    return try? JSONDecoder().decode(NotedProblem.self, from: data)
  }
}
