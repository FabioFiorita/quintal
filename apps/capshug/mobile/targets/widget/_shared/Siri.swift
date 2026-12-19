import AppIntents
import Foundation
import QuintalAppleKit
import WidgetKit

/// What Siri says when an action can't be done, spoken in place of a result.
struct SiriReply: Error, CustomLocalizedStringResourceConvertible {
  let text: String

  init(_ key: String, _ arguments: String...) {
    text = Siri.text(key, arguments)
  }

  var localizedStringResource: LocalizedStringResource { "\(text)" }
}

enum Siri {
  static func text(_ key: String, _ arguments: [String] = []) -> String {
    String(format: String(localized: String.LocalizationValue(key)), arguments: arguments)
  }

  static func dialog(_ key: String, _ arguments: String...) -> IntentDialog {
    IntentDialog("\(text(key, arguments))")
  }

  /// The signed-in client and a snapshot read again from the server, so Siri answers from now.
  static func ready() async throws -> (ActionClient, WidgetSnapshot) {
    guard let saved = NextMedicine.store.saved(), let client = NextMedicine.store.client(for: saved) else {
      throw SiriReply("widget.signIn")
    }
    await NextMedicine.store.refresh(with: client)
    guard let fresh = NextMedicine.store.saved() else { throw SiriReply("widget.signIn") }
    return (client, fresh.snapshot)
  }

  static func medicine(_ id: String, in snapshot: WidgetSnapshot) throws -> WidgetMedicine {
    guard let medicine = snapshot.medicines?.first(where: { $0.id == id }) else {
      throw SiriReply("siri.gone")
    }
    return medicine
  }

  /// The medicine's earliest dose still to take that is due by the end of today on the person's
  /// wall clock, so "I took it" late at night doesn't take tomorrow morning's dose.
  static func doseToday(of medicineId: String, in snapshot: WidgetSnapshot, now: Date = .now)
    -> WidgetDose?
  {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = snapshot.timeZone.flatMap(TimeZone.init(identifier:)) ?? .current
    guard let tomorrow = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now))
    else { return nil }
    return snapshot.doses.first { dose in
      dose.medicineId == medicineId && dose.dueAt < tomorrow && (dose.missedAt.map { $0 > now } ?? true)
    }
  }

  /// Sends a change and returns the server's answer, or throws what Siri should say instead.
  static func send(_ client: ActionClient, _ path: String, _ body: (any Encodable)? = nil)
    async throws -> Data
  {
    let outcome: ActionOutcome
    if let body {
      outcome = await client.send("POST", path, body: body)
    } else {
      outcome = await client.send("POST", path)
    }
    switch outcome {
    case let .done(data):
      await NextMedicine.store.refresh(with: client)
      WidgetCenter.shared.reloadAllTimelines()
      return data
    case .refused(status: 401, code: _):
      throw SiriReply("widget.signIn")
    case .refused(status: 402, code: _):
      throw SiriReply("siri.subscribe")
    case .refused(status: 404, code: _):
      throw SiriReply("siri.gone")
    case .offline:
      throw SiriReply("widget.offline")
    case .refused, .failed:
      throw SiriReply("siri.failed")
    }
  }

  static func newId() -> String {
    UUID().uuidString.lowercased()
  }
}

/// "I took my Losartana in Capshug": records the medicine's dose for today through the same Take
/// the widget uses, or, for an as-needed medicine with nothing scheduled, asks how much.
struct LogDoseIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.logDose"

  @Parameter(title: "widget.medicine", requestValueDialog: IntentDialog("siri.whichMedicine"))
  var medicine: MedicineEntity

  @Parameter(title: "siri.amount", requestValueDialog: IntentDialog("siri.howMuch"))
  var amount: Double?

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let (client, snapshot) = try await Siri.ready()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    if chosen.paused { throw SiriReply("siri.medicinePaused", chosen.name) }
    if let dose = Siri.doseToday(of: chosen.id, in: snapshot) {
      if snapshot.subscriptionRequired { throw SiriReply("widget.subscribe") }
      guard dose.canTake(at: .now) else { throw SiriReply("siri.reviewDose") }
      switch await NextMedicine.take(doses: [AlarmDose(id: dose.id, version: dose.version)]) {
      case .taken:
        WidgetCenter.shared.reloadAllTimelines()
        return .result(dialog: Siri.dialog("siri.recorded", chosen.name))
      case .signedOut:
        throw SiriReply("widget.signIn")
      case .problem(.subscribe):
        throw SiriReply("widget.subscribe")
      case .problem(.offline):
        throw SiriReply("widget.offline")
      case .problem(.failed):
        throw SiriReply("siri.failed")
      }
    }
    guard chosen.asNeeded else { throw SiriReply("siri.noDoseToday", chosen.name) }
    guard let amount, amount > 0 else { throw $amount.needsValueError() }
    _ = try await Siri.send(
      client, "api/medicines/\(chosen.id)/doses", LogDose(id: Siri.newId(), amount: amount))
    return .result(dialog: Siri.dialog("siri.recorded", chosen.name))
  }
}

/// "Refill Losartana in Capshug": adds a refill with its quantity and, if given, price and date.
struct RefillIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.refill"

  @Parameter(title: "widget.medicine", requestValueDialog: IntentDialog("siri.whichMedicine"))
  var medicine: MedicineEntity

  @Parameter(title: "siri.quantity", requestValueDialog: IntentDialog("siri.howMany"))
  var quantity: Double

  @Parameter(title: "siri.price")
  var price: IntentCurrencyAmount?

  @Parameter(title: "siri.date")
  var date: Date?

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let (client, snapshot) = try await Siri.ready()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    guard quantity > 0 else { throw $quantity.needsValueError() }
    let refill = Refill(
      id: Siri.newId(), quantity: quantity,
      priceCents: price.map {
        NSDecimalNumber(decimal: $0.amount * 100).rounding(accordingToBehavior: nil).intValue
      },
      currency: price?.currencyCode, occurredAt: date)
    let data = try await Siri.send(client, "api/medicines/\(chosen.id)/stock", refill)
    let stock = (try? JSONDecoder().decode(RefilledMedicine.self, from: data))?.stock
    return .result(
      dialog: Siri.dialog("siri.refilled", chosen.name, (stock ?? quantity).formatted()))
  }
}

private struct LogDose: Encodable {
  let id: String
  let amount: Double
}

private struct Refill: Encodable {
  let id: String
  let kind = "refill"
  let quantity: Double
  let priceCents: Int?
  let currency: String?
  let occurredAt: Date?
}

private struct PauseIndefinitely: Encodable {
  private enum CodingKeys: CodingKey { case until }

  func encode(to encoder: Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    try container.encodeNil(forKey: .until)
  }
}

private struct RefilledMedicine: Decodable {
  let stock: Double?
}

/// "What's running low in Capshug": names the medicines whose stock is running low.
struct RunningLowIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.runningLow"

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let (_, snapshot) = try await Siri.ready()
    let low = (snapshot.medicines ?? []).filter(\.runningLow).map(\.name)
    switch low.count {
    case 0:
      return .result(dialog: Siri.dialog("siri.nothingLow"))
    case 1:
      return .result(dialog: Siri.dialog("siri.oneLow", low[0]))
    default:
      return .result(dialog: Siri.dialog("siri.manyLow", low.formatted(.list(type: .and))))
    }
  }
}

/// "Pause Losartana in Capshug": pauses until the person resumes it.
struct PauseMedicineIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.pause"

  @Parameter(title: "widget.medicine", requestValueDialog: IntentDialog("siri.whichMedicine"))
  var medicine: MedicineEntity

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let (client, snapshot) = try await Siri.ready()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    _ = try await Siri.send(client, "api/medicines/\(chosen.id)/pause", PauseIndefinitely())
    return .result(dialog: Siri.dialog("siri.paused", chosen.name))
  }
}

/// "Resume Losartana in Capshug": ends the pause now.
struct ResumeMedicineIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.resume"

  @Parameter(title: "widget.medicine", requestValueDialog: IntentDialog("siri.whichMedicine"))
  var medicine: MedicineEntity

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let (client, snapshot) = try await Siri.ready()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    _ = try await Siri.send(client, "api/medicines/\(chosen.id)/resume")
    return .result(dialog: Siri.dialog("siri.resumed", chosen.name))
  }
}

struct CapshugShortcuts: AppShortcutsProvider {
  /// Opening the medicine comes first: Spotlight shows one row per medicine name and its icon is
  /// the only hint of what a tap does, so searching "Losartana" should open its page rather than
  /// log, refill, pause or resume it.
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: OpenMedicineIntent(),
      phrases: [
        "Open \(\.$target) in \(.applicationName)"
      ],
      shortTitle: "siri.openMedicine",
      systemImageName: "pill")
    AppShortcut(
      intent: LogDoseIntent(),
      phrases: [
        "I took my \(\.$medicine) in \(.applicationName)",
        "Log \(\.$medicine) in \(.applicationName)",
        "Log a dose in \(.applicationName)",
      ],
      shortTitle: "siri.logDose",
      systemImageName: "pills")
    AppShortcut(
      intent: RefillIntent(),
      phrases: [
        "Refill \(\.$medicine) in \(.applicationName)",
        "Refill a medicine in \(.applicationName)",
      ],
      shortTitle: "siri.refill",
      systemImageName: "shippingbox")
    AppShortcut(
      intent: RunningLowIntent(),
      phrases: [
        "What's running low in \(.applicationName)",
        "Which medicines are running low in \(.applicationName)",
      ],
      shortTitle: "siri.runningLow",
      systemImageName: "exclamationmark.triangle")
    AppShortcut(
      intent: PauseMedicineIntent(),
      phrases: [
        "Pause \(\.$medicine) in \(.applicationName)",
        "Pause a medicine in \(.applicationName)",
      ],
      shortTitle: "siri.pause",
      systemImageName: "pause.circle")
    AppShortcut(
      intent: ResumeMedicineIntent(),
      phrases: [
        "Resume \(\.$medicine) in \(.applicationName)",
        "Resume a medicine in \(.applicationName)",
      ],
      shortTitle: "siri.resume",
      systemImageName: "play.circle")
  }

  static let shortcutTileColor: ShortcutTileColor = .purple
}

/// Has Siri read the medicines again after the app saves a new snapshot, so "Pause Losartana"
/// knows a medicine added since, and puts the same medicines in Spotlight.
@objc(CapshugShortcutsRefresh)
final class CapshugShortcutsRefresh: NSObject, AppShortcutsRefresh {
  static func refresh() {
    CapshugShortcuts.updateAppShortcutParameters()
    Task { await MedicineSpotlight.index() }
  }
}
