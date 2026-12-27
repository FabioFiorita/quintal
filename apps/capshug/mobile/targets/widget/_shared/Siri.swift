// Only in the app. iOS runs an action that the widget also has inside the widget while the app is
// closed, and there it finds no App Shortcuts and refuses. CI compiles only the widget, so it sets
// CHECK_APP_SWIFT to check this file too.
#if canImport(ExpoModulesCore) || CHECK_APP_SWIFT
import AppIntents
import Foundation
import QuintalAppleKit
import WidgetKit

extension Siri {
  /// A snapshot read again from the server, so Siri answers from now.
  static func freshSnapshot() async throws -> WidgetSnapshot {
    await NextMedicine.store.refresh(with: try NextMedicine.store.signedIn())
    guard let fresh = NextMedicine.store.saved() else { throw SiriReply("widget.signIn") }
    return fresh.snapshot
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
}

/// What Spotlight runs when someone taps a medicine: Capshug opens on its page. iOS opens the app
/// first, then runs this inside it, so the page goes to the app's router through @quintal/apple.
struct OpenMedicineIntent: OpenIntent {
  static let title: LocalizedStringResource = "siri.openMedicine"

  @Parameter(title: "widget.medicine")
  var target: MedicineEntity

  init() {}

  func perform() async throws -> some IntentResult {
    RequestedPages.open("/medicines/\(target.id)")
    return .result()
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
    let snapshot = try await Siri.freshSnapshot()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    if chosen.paused { throw SiriReply("siri.medicinePaused", chosen.label) }
    if let dose = Siri.doseToday(of: chosen.id, in: snapshot) {
      if snapshot.subscriptionRequired { throw SiriReply("widget.subscribe") }
      guard dose.canTake(at: .now) else { throw SiriReply("siri.reviewDose") }
      let taking = [AlarmDose(id: dose.id, version: dose.version)]
      switch await NextMedicine.take(doses: taking, via: .siri) {
      case .taken:
        WidgetCenter.shared.reloadAllTimelines()
        return .result(dialog: Siri.dialog("siri.recorded", chosen.label))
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
    guard chosen.asNeeded else { throw SiriReply("siri.noDoseToday", chosen.label) }
    guard let amount, amount > 0 else { throw $amount.needsValueError() }
    _ = try await NextMedicine.store.change(
      "POST", "api/medicines/\(chosen.id)/doses", LogDose(id: Siri.newId(), amount: amount))
    return .result(dialog: Siri.dialog("siri.recorded", chosen.label))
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
    let snapshot = try await Siri.freshSnapshot()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    guard quantity > 0 else { throw $quantity.needsValueError() }
    let refill = Refill(
      id: Siri.newId(), quantity: quantity,
      priceCents: price.map {
        NSDecimalNumber(decimal: $0.amount * 100).rounding(accordingToBehavior: nil).intValue
      },
      currency: price?.currencyCode, occurredAt: date)
    let data = try await NextMedicine.store.change(
      "POST", "api/medicines/\(chosen.id)/stock", refill)
    let stock = (try? JSONDecoder().decode(RefilledMedicine.self, from: data))?.stock
    return .result(
      dialog: Siri.dialog("siri.refilled", chosen.label, (stock ?? quantity).formatted()))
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
    let snapshot = try await Siri.freshSnapshot()
    let low = (snapshot.medicines ?? []).filter(\.runningLow).map(\.label)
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

/// "Pause Losartana in Capshug": asks first, then pauses until the person resumes it. iPhone search
/// shows this action under the medicine's name, where a tap looks like it opens the medicine.
struct PauseMedicineIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.pause"

  @Parameter(title: "widget.medicine", requestValueDialog: IntentDialog("siri.whichMedicine"))
  var medicine: MedicineEntity

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let snapshot = try await Siri.freshSnapshot()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    try await requestConfirmation(dialog: Siri.dialog("siri.confirmPause", chosen.label))
    _ = try await NextMedicine.store.change(
      "POST", "api/medicines/\(chosen.id)/pause", PauseIndefinitely())
    return .result(dialog: Siri.dialog("siri.paused", chosen.label))
  }
}

/// "Resume Losartana in Capshug": ends the pause now.
struct ResumeMedicineIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.resume"

  @Parameter(title: "widget.medicine", requestValueDialog: IntentDialog("siri.whichMedicine"))
  var medicine: MedicineEntity

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let snapshot = try await Siri.freshSnapshot()
    let chosen = try Siri.medicine(medicine.id, in: snapshot)
    _ = try await NextMedicine.store.change("POST", "api/medicines/\(chosen.id)/resume")
    return .result(dialog: Siri.dialog("siri.resumed", chosen.label))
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
    let medicines = NextMedicine.store.saved()?.snapshot.medicines ?? []
    guard AppShortcutNames.changed(to: medicines.map { "\($0.id) \($0.label)" }) else { return }
    CapshugShortcuts.updateAppShortcutParameters()
    Task { await Spotlight.show(medicines.map(MedicineEntity.init)) { "/medicines/\($0.id)" } }
  }
}
#endif
