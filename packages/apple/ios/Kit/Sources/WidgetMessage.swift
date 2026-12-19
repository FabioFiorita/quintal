#if os(iOS)
import SwiftUI
import WidgetKit

/// The one sentence a widget shows when it has nothing else to show, such as signed out.
public struct WidgetMessage: View {
  @Environment(\.widgetFamily) private var family
  private let key: LocalizedStringKey

  public init(_ key: LocalizedStringKey) {
    self.key = key
  }

  public var body: some View {
    if family == .accessoryInline {
      Text(key)
    } else {
      Text(key)
        .font(family == .accessoryRectangular ? .headline : .subheadline)
        .foregroundStyle(.secondary)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }
}
#endif
