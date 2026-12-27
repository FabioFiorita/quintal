import CoreSpotlight
import Foundation
@testable import QuintalAppleKit
import Testing

@Suite struct ServerJSONTests {
  @Test func serverDates() throws {
    let decoder = ServerJSON.decoder
    let whole = try decoder.decode(Date.self, from: Data(#""1970-01-01T00:00:01Z""#.utf8))
    let fractional = try decoder.decode(Date.self, from: Data(#""1970-01-01T00:00:01.125Z""#.utf8))
    #expect(whole == Date(timeIntervalSince1970: 1))
    #expect(fractional == Date(timeIntervalSince1970: 1.125))
    let encoded = try ServerJSON.encoder.encode(fractional)
    #expect(try decoder.decode(Date.self, from: encoded) == fractional)
  }

  @Test func invalidDate() {
    #expect(throws: DecodingError.self) {
      try ServerJSON.decoder.decode(Date.self, from: Data(#""yesterday""#.utf8))
    }
  }
}

@Suite struct AlarmDoseTests {
  @Test func reviewWholeAlarm() {
    let doses = AlarmDose.decode(
      #"[{"id":"a","version":1},{"id":"b","version":2,"reviewAt":"1970-01-01T00:00:02.000Z"}]"#)
    #expect(!AlarmDose.needsReview(doses, at: Date(timeIntervalSince1970: 1)))
    #expect(AlarmDose.needsReview(doses, at: Date(timeIntervalSince1970: 2)))
  }

  @Test func doses() {
    #expect(AlarmDose.decode(#"[{"id":"a","version":3},{"id":"b","version":4}]"#) == [
      AlarmDose(id: "a", version: 3), AlarmDose(id: "b", version: 4),
    ])
  }

  @Test(arguments: ["", "[]", "[", #"[{"id":"a"}]"#])
  func emptyOrInvalid(_ text: String) {
    #expect(AlarmDose.decode(text).isEmpty)
  }
}

@Suite(.serialized) struct RequestedPagesTests {
  @Test func opensOnce() async {
    await confirmation("A page is ready") { notified in
      let center = NotificationCenter.default
      let observer = center.addObserver(forName: RequestedPages.requested, object: nil, queue: nil) { _ in
        notified()
      }
      defer { center.removeObserver(observer) }
      RequestedPages.open("/medicines/a")
      #expect(RequestedPages.take() == "/medicines/a")
      #expect(RequestedPages.take() == nil)
    }
  }

  @Test func latestRequestWins() {
    RequestedPages.open("/medicines/a")
    RequestedPages.open("/medicines/b")
    #expect(RequestedPages.take() == "/medicines/b")
  }
}

@Suite struct AppShortcutNamesTests {
  @Test func onlyWhenANameChanged() {
    #expect(AppShortcutNames.changed(to: ["1 Groceries", "2 Trip"]))
    #expect(!AppShortcutNames.changed(to: ["2 Trip", "1 Groceries"]))
    #expect(AppShortcutNames.changed(to: ["1 Shopping", "2 Trip"]))
    #expect(AppShortcutNames.changed(to: []))
    #expect(!AppShortcutNames.changed(to: []))
  }
}

@Suite struct SpotlightTests {
  @available(macOS 15, *)
  @Test func tappedResultOpensItsPage() {
    let tap = NSUserActivity(activityType: CSSearchableItemActionType)
    tap.userInfo = [CSSearchableItemActivityIdentifier: "/lists/a"]
    #expect(Spotlight.page(from: tap) == "/lists/a")
    #expect(Spotlight.page(from: NSUserActivity(activityType: "other")) == nil)
  }
}

@Suite struct UsageEventsTests {
  private func events(_ data: Data?) throws -> [UsageEvent] {
    try JSONDecoder().decode([UsageEvent].self, from: #require(data))
  }

  @Test func waitInOrder() throws {
    let first = UsageEvents.adding("shortcut_used", ["via": "widget"], to: nil)
    let both = UsageEvents.adding("shortcut_used", ["via": "siri"], to: first)
    #expect(try events(both).map(\.properties) == [["via": "widget"], ["via": "siri"]])
  }

  @Test func oldestMakeRoom() throws {
    var saved: Data?
    for number in 0...UsageEvents.most {
      saved = UsageEvents.adding("shortcut_used", ["via": "\(number)"], to: saved)
    }
    let kept = try events(saved)
    #expect(kept.count == UsageEvents.most)
    #expect(kept.first?.properties == ["via": "1"])
  }

  @Test func unreadableFileStartsOver() throws {
    let saved = UsageEvents.adding("shortcut_used", ["via": "siri"], to: Data("[".utf8))
    #expect(try events(saved).count == 1)
  }
}
