export function CameraView({ accessibilityLabel }: { accessibilityLabel?: string }) {
  return <div role="img" aria-label={accessibilityLabel} />;
}

export function useCameraPermissions() {
  return [{ granted: true, canAskAgain: true }, async () => undefined] as const;
}
