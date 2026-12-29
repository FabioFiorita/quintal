export function useVideoPlayer(src: string) {
  return {
    src,
    status: "readyToPlay",
    videoTrack: null,
    currentTime: 0,
    playing: false,
    play() {},
    pause() {},
    seekBy() {},
    async replaceAsync() {},
  };
}

export function VideoView({
  player,
  accessibilityLabel,
}: {
  player: { src: string };
  accessibilityLabel?: string;
}) {
  return <video src={player.src} aria-label={accessibilityLabel} controls muted />;
}
