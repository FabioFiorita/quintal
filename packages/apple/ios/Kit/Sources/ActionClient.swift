import Foundation

public enum ActionOutcome: Sendable {
  case done(Data)
  case refused(status: Int, code: String?)
  case offline
  case failed
}

public struct ActionClient: Sendable {
  public let server: URL
  public let token: String
  public let appVersion: String?
  /// How long to wait for the server, in seconds.
  public var timeout: TimeInterval = 20
  private let session: URLSession

  public init(
    server: URL, token: String,
    appVersion: String? = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String,
    session: URLSession = .shared
  ) {
    self.server = server
    self.token = token
    self.appVersion = appVersion
    self.session = session
  }

  public init?(server: URL?, sessionKey: String, appGroup: String) {
    guard let server, let token = SharedSession.token(key: sessionKey, appGroup: appGroup) else {
      return nil
    }
    self.init(server: server, token: token)
  }

  public func send<Body: Encodable>(_ method: String, _ path: String, body: Body) async -> ActionOutcome {
    guard let json = try? ServerJSON.encoder.encode(body) else { return .failed }
    return await send(method, path, json: json)
  }

  public func send(_ method: String, _ path: String, json: Data? = nil) async -> ActionOutcome {
    var request = URLRequest(url: server.appendingPathComponent(path))
    request.httpMethod = method
    request.cachePolicy = .reloadIgnoringLocalCacheData
    if let appVersion, !appVersion.isEmpty {
      request.setValue(appVersion, forHTTPHeaderField: "app-version")
    }
    request.timeoutInterval = timeout
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    if let json {
      request.httpBody = json
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    }
    do {
      let (data, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse else { return .failed }
      if (200..<300).contains(http.statusCode) { return .done(data) }
      let code = (try? JSONDecoder().decode(Refusal.self, from: data))?.error
      return .refused(status: http.statusCode, code: code)
    } catch let error as URLError where Self.offlineCodes.contains(error.code) {
      return .offline
    } catch {
      return .failed
    }
  }

  private static let offlineCodes: Set<URLError.Code> = [
    .notConnectedToInternet, .networkConnectionLost, .cannotFindHost, .cannotConnectToHost,
    .timedOut, .dataNotAllowed, .internationalRoamingOff,
  ]
}

private struct Refusal: Decodable {
  let error: String
}
