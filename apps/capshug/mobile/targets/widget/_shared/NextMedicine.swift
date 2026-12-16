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
  let takeFrom: Date?
  let takeUntil: Date?

  func canTake(at date: Date) -> Bool {
    guard let takeFrom, date >= takeFrom else { return false }
    if let takeUntil, date >= takeUntil { return false }
    return missedAt.map { date < $0 } ?? true
  }
}

enum RunsOut: Codable, Hashable, Sendable {
  case ranOut
  case today
  case tomorrow
  case inDays(Int)

  private enum CodingKeys: String, CodingKey {
    case kind
    case days
  }

  init(from decoder: Decoder) throws {
    let container = try decoder.container(keyedBy: CodingKeys.self)
    switch try container.decode(String.self, forKey: .kind) {
    case "ranOut": self = .ranOut
    case "today": self = .today
    case "tomorrow": self = .tomorrow
    default: self = .inDays(try container.decode(Int.self, forKey: .days))
    }
  }

  func encode(to encoder: Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    switch self {
    case .ranOut: try container.encode("ranOut", forKey: .kind)
    case .today: try container.encode("today", forKey: .kind)
    case .tomorrow: try container.encode("tomorrow", forKey: .kind)
    case let .inDays(days):
      try container.encode("inDays", forKey: .kind)
      try container.encode(days, forKey: .days)
    }
  }
}

struct WidgetMedicine: Codable, Hashable, Sendable {
  let id: String
  let name: String
  let paused: Bool
  let asNeeded: Bool
  let stock: Double?
  let runningLow: Bool
  let runsOut: RunsOut?
}

struct WidgetSnapshot: Codable, Sendable {
  let timeZone: String?
  let doses: [WidgetDose]
  /// Missing in a snapshot an older app wrote, until the app or the widget reads it again.
  let medicines: [WidgetMedicine]?
  let subscriptionRequired: Bool

  /// The same snapshot with only one medicine's doses, for the widget that follows it.
  func only(_ medicineId: String) -> WidgetSnapshot {
    WidgetSnapshot(
      timeZone: timeZone,
      doses: doses.filter { $0.medicineId == medicineId },
      medicines: medicines,
      subscriptionRequired: subscriptionRequired)
  }
}

enum TakeProblem: String, Codable, Sendable {
  case subscribe
  case offline
  case failed
}

enum TakeOutcome: Sendable {
  case taken
  case signedOut
  case problem(TakeProblem)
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
  let date: Date
  let problem: TakeProblem?
  let problemDoseId: String?

  var next: WidgetDose { doses[0] }
  /// The doses due at the same time as the next one: the ones Take is for.
  var dueNext: [WidgetDose] { doses.filter { $0.dueAt == next.dueAt } }
  var timeZone: TimeZone { calendar.timeZone }
  func canTake(_ dose: WidgetDose) -> Bool {
    problem != .subscribe && dose.canTake(at: date)
  }

  func isTomorrow(_ dose: WidgetDose) -> Bool {
    calendar.startOfDay(for: dose.dueAt) > calendar.startOfDay(for: date)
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

  static func entries(from now: Date, only medicineId: String? = nil) -> [NextMedicineEntry] {
    guard let saved = saved() else { return [NextMedicineEntry(date: now, state: .signedOut)] }
    let snapshot = medicineId.map(saved.snapshot.only) ?? saved.snapshot
    let timeZone = snapshot.timeZone.flatMap(TimeZone.init(identifier:)) ?? .current
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = timeZone
    let noted = notedProblem()
    let midnight = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now))
    let changes = snapshot.doses.flatMap { dose in
      [dose.takeFrom, dose.takeUntil, dose.missedAt].compactMap { $0 }
    } + [midnight].compactMap { $0 }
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
        date: date,
        problem: snapshot.subscriptionRequired ? .subscribe : notedOpen?.problem,
        problemDoseId: snapshot.subscriptionRequired ? nil : notedOpen?.doseId))
  }

  /// The medicines the snapshot lists, read again first when the snapshot predates them.
  static func medicines() async -> [WidgetMedicine] {
    guard let saved = saved() else { return [] }
    if let medicines = saved.snapshot.medicines { return medicines }
    guard let client = client(for: saved) else { return [] }
    await refresh(with: client)
    return NextMedicine.saved()?.snapshot.medicines ?? []
  }

  static func refreshIfOld(now: Date) async {
    guard let saved = saved(), let client = client(for: saved) else { return }
    if saved.snapshot.medicines != nil, saved.snapshot.doses.allSatisfy({ $0.takeFrom != nil }),
      let writtenAt = SnapshotShelf.modifiedAt(appGroup: Capshug.appGroup),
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

  @discardableResult
  static func take(doses: [AlarmDose]) async -> TakeOutcome {
    guard let first = doses.first else { return .taken }
    guard let saved = saved(), let client = client(for: saved) else {
      signOut()
      return .signedOut
    }
    switch await client.send("POST", "api/doses/take", body: ["doses": doses]) {
    case .done:
      problemFile.remove()
      if await refresh(with: client) { return .taken }
      let taken = Set(doses.map(\.id))
      let left = WidgetSnapshot(
        timeZone: saved.snapshot.timeZone,
        doses: saved.snapshot.doses.filter { !taken.contains($0.id) },
        medicines: saved.snapshot.medicines,
        subscriptionRequired: false)
      if let data = try? ServerJSON.encoder.encode(left) {
        SnapshotShelf.write(snapshot: data, server: client.server, appGroup: Capshug.appGroup)
      }
      return .taken
    case .refused(status: 409, code: _):
      // The dose changed elsewhere; the widget shows what is true now, and Siri asks to try again.
      if await refresh(with: client) {
        problemFile.remove()
        return .problem(.failed)
      }
      return record(.failed, doseId: first.id)
    case .refused(status: 401, code: _):
      signOut()
      return .signedOut
    case .refused(status: 402, code: _):
      return record(.subscribe, doseId: first.id)
    case .offline:
      return record(.offline, doseId: first.id)
    case .refused, .failed:
      return record(.failed, doseId: first.id)
    }
  }

  private static func signOut() {
    SnapshotShelf.remove(appGroup: Capshug.appGroup)
    problemFile.remove()
  }

  private static func record(_ problem: TakeProblem, doseId: String) -> TakeOutcome {
    if let data = try? JSONEncoder().encode(NotedProblem(problem: problem, doseId: doseId)) {
      problemFile.write(data)
    }
    return .problem(problem)
  }

  private static func notedProblem() -> NotedProblem? {
    guard let data = problemFile.read() else { return nil }
    return try? JSONDecoder().decode(NotedProblem.self, from: data)
  }
}
