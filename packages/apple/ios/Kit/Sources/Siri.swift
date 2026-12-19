import AppIntents
import Foundation
import WidgetKit

/// What Siri says when an action can't be done, spoken in place of a result.
public struct SiriReply: Error, CustomLocalizedStringResourceConvertible {
  public let text: String

  public init(_ key: String, _ arguments: String...) {
    text = Siri.text(key, arguments)
  }

  public var localizedStringResource: LocalizedStringResource { "\(text)" }
}

/// The words come from the app's own string catalog.
public enum Siri {
  public static func text(_ key: String, _ arguments: [String] = []) -> String {
    String(format: String(localized: String.LocalizationValue(key)), arguments: arguments)
  }

  public static func dialog(_ key: String, _ arguments: String...) -> IntentDialog {
    IntentDialog("\(text(key, arguments))")
  }

  public static func newId() -> String {
    UUID().uuidString.lowercased()
  }
}

/// What Siri and Shortcuts do with the server. Each refusal is a sentence of the app's catalog:
/// `widget.signIn`, `widget.offline`, `siri.subscribe`, `siri.gone` or `siri.failed`.
extension WidgetStore {
  /// The signed-in client, or what Siri should say instead.
  public func signedIn() throws -> ActionClient {
    guard let saved = saved(), let client = client(for: saved) else {
      throw SiriReply("widget.signIn")
    }
    return client
  }

  /// Returns the server's answer, or throws what Siri should say instead.
  public func send(_ method: String, _ path: String, _ body: (any Encodable)? = nil)
    async throws -> Data
  {
    let client = try signedIn()
    let outcome: ActionOutcome
    if let body {
      outcome = await client.send(method, path, body: body)
    } else {
      outcome = await client.send(method, path)
    }
    switch outcome {
    case let .done(data):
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

  /// Sends a change and has the widgets show it.
  public func change(_ method: String, _ path: String, _ body: (any Encodable)? = nil)
    async throws -> Data
  {
    let data = try await send(method, path, body)
    await showChanges()
    return data
  }

  public func showChanges() async {
    if let client = try? signedIn() { await refresh(with: client) }
    WidgetCenter.shared.reloadAllTimelines()
  }
}
