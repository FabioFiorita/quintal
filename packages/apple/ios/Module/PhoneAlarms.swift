import AlarmKit
import AppIntents
import ExpoModulesCore
import QuintalAppleKit
import SwiftUI

final class TakeIntentsMissingException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "The app has no class named \(param) that makes the alarm's Take intent. Add it to the app target, for example in the widget's _shared folder."
  }
}

struct PlannedPhoneAlarm: Decodable {
  struct Take: Decodable {
    let label: String
    let doses: String
  }

  let id: UUID
  let at: Date
  let title: String
  let take: Take?
}

@available(iOS 26.1, *)
struct QuintalAlarmMetadata: AlarmMetadata {}

@available(iOS 26.1, *)
enum PhoneAlarms {
  static var access: String {
    switch AlarmManager.shared.authorizationState {
    case .notDetermined: "not_asked"
    case .authorized: "allowed"
    case .denied: "denied"
    @unknown default: "denied"
    }
  }

  static func requestAccess() async throws -> String {
    _ = try await AlarmManager.shared.requestAuthorization()
    return access
  }

  static func replace(json: String, tint: String, takeIntents: String) async throws -> [String] {
    guard AlarmManager.shared.authorizationState == .authorized else { return [] }
    guard let intents = NSClassFromString(takeIntents) as? AlarmTakeIntents.Type else {
      throw TakeIntentsMissingException(takeIntents)
    }
    let planned = try ServerJSON.decoder.decode([PlannedPhoneAlarm].self, from: Data(json.utf8))
    let current = try AlarmManager.shared.alarms
    let ringing = Set(current.filter { $0.state == .alerting }.map(\.id))
    for alarm in current where !ringing.contains(alarm.id) {
      try AlarmManager.shared.cancel(id: alarm.id)
    }
    var scheduled = ringing.filter { id in planned.contains { $0.id == id } }.map(\.uuidString)
    for alarm in planned where !ringing.contains(alarm.id) {
      let presentation = AlarmPresentation(
        alert: AlarmPresentation.Alert(
          title: LocalizedStringResource(stringLiteral: alarm.title),
          secondaryButton: alarm.take.map {
            AlarmButton(
              text: LocalizedStringResource(stringLiteral: $0.label), textColor: .white,
              systemImageName: "checkmark")
          },
          secondaryButtonBehavior: alarm.take == nil ? nil : .custom))
      let configuration = AlarmManager.AlarmConfiguration.alarm(
        schedule: .fixed(alarm.at),
        attributes: AlarmAttributes(
          presentation: presentation, metadata: QuintalAlarmMetadata(), tintColor: color(tint)),
        secondaryIntent: alarm.take.map { intents.take(alarm: alarm.id.uuidString, doses: $0.doses) })
      do {
        _ = try await AlarmManager.shared.schedule(id: alarm.id, configuration: configuration)
      } catch AlarmManager.AlarmError.maximumLimitReached {
        break
      }
      scheduled.append(alarm.id.uuidString)
    }
    return scheduled
  }

  static func cancel(_ ids: [String]) {
    guard AlarmManager.shared.authorizationState == .authorized else { return }
    for id in ids.compactMap(UUID.init(uuidString:)) {
      try? AlarmManager.shared.cancel(id: id)
    }
  }

  static func hasAlarms() throws -> Bool {
    guard AlarmManager.shared.authorizationState == .authorized else { return false }
    return try !AlarmManager.shared.alarms.isEmpty
  }

  static func cancelAll() throws -> Int {
    guard AlarmManager.shared.authorizationState == .authorized else { return 0 }
    let alarms = try AlarmManager.shared.alarms
    for alarm in alarms {
      try AlarmManager.shared.cancel(id: alarm.id)
    }
    return alarms.count
  }

  private static func color(_ hex: String) -> Color {
    let value = UInt32(hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")), radix: 16) ?? 0
    return Color(
      red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255,
      blue: Double(value & 0xFF) / 255)
  }
}
