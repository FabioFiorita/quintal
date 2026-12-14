import Foundation
import QuintalAppleKit
import Testing

@Suite struct ActionClientTests {
  private let session: URLSession

  init() {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.protocolClasses = [ActionProtocol.self]
    session = URLSession(configuration: configuration)
  }

  private func client(version: String? = nil) -> ActionClient {
    ActionClient(
      server: URL(string: "https://example.invalid")!, token: "test-token",
      appVersion: version, session: session)
  }

  @Test func sendsTypedBody() async {
    struct Refill: Encodable {
      let occurredAt: Date
    }
    let body = Refill(occurredAt: Date(timeIntervalSince1970: 1.125))
    guard case let .done(data) = await client(version: "2.3").send("POST", "stock", body: body)
    else {
      Issue.record("Expected the created refill")
      return
    }
    #expect(String(decoding: data, as: UTF8.self) == #"{"occurredAt":"1970-01-01T00:00:01.125Z"}"#)
  }

  @Test(arguments: [nil, ""] as [String?])
  func omitsMissingVersion(_ version: String?) async {
    guard case .done = await client(version: version).send("GET", "snapshot")
    else {
      Issue.record("Expected the snapshot")
      return
    }
  }

  @Test(arguments: [401, 402, 404])
  func refused(_ status: Int) async {
    guard case let .refused(actual, code) = await client().send("GET", String(status))
    else {
      Issue.record("Expected a refusal")
      return
    }
    #expect(actual == status)
    #expect(code == "denied")
  }

  @Test func offline() async {
    guard case .offline = await client().send("GET", "offline")
    else {
      Issue.record("Expected an offline result")
      return
    }
  }

  @Test func unexpectedFailure() async {
    guard case .failed = await client().send("GET", "unexpected")
    else {
      Issue.record("Expected a failure")
      return
    }
  }
}

private final class ActionProtocol: URLProtocol {
  override class func canInit(with request: URLRequest) -> Bool { true }
  override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
  override func stopLoading() {}

  override func startLoading() {
    let url = request.url!
    let status: Int
    let data: Data
    #expect(request.cachePolicy == .reloadIgnoringLocalCacheData)
    #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer test-token")
    switch url.path {
    case "/stock":
      #expect(request.httpMethod == "POST")
      #expect(request.value(forHTTPHeaderField: "app-version") == "2.3")
      #expect(request.value(forHTTPHeaderField: "Content-Type") == "application/json")
      status = 201
      if let stream = request.httpBodyStream {
        stream.open()
        defer { stream.close() }
        var bytes = [UInt8](repeating: 0, count: 1024)
        let count = stream.read(&bytes, maxLength: bytes.count)
        data = Data(bytes.prefix(max(count, 0)))
      } else {
        data = request.httpBody ?? Data()
      }
    case "/snapshot":
      #expect(request.value(forHTTPHeaderField: "app-version") == nil)
      status = 200
      data = Data()
    case "/offline", "/unexpected":
      let error = URLError(url.path == "/offline" ? .notConnectedToInternet : .badServerResponse)
      client?.urlProtocol(self, didFailWithError: error)
      return
    default:
      status = Int(url.lastPathComponent) ?? 500
      data = Data(#"{"error":"denied"}"#.utf8)
    }
    let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)!
    client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
    client?.urlProtocol(self, didLoad: data)
    client?.urlProtocolDidFinishLoading(self)
  }
}
