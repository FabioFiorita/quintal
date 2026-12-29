export function WebView({ accessibilityLabel }: { accessibilityLabel?: string }) {
  return <iframe title={accessibilityLabel} />;
}
