import type { ChangeSide } from "@porcelain/contracts/rules";

export interface PlayerState {
  readonly time: number;
  readonly length: number;
  readonly playing: boolean;
  readonly ratio: number;
  readonly failed: readonly ChangeSide[];
}

export type PlayerOrder =
  | { readonly show: ChangeSide }
  | { readonly play: boolean }
  | { readonly seek: number }
  | { readonly rate: number };

const quoted = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");

export const orderScript = (order: PlayerOrder) => `window.order(${quoted(order)}); true;`;

export const playerPage = (
  videos: Partial<Record<ChangeSide, { src: string; poster: string | undefined }>>,
  first: ChangeSide,
  background: string,
) => `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: ${background}; }
  video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; visibility: hidden; }
  video.shown { visibility: visible; }
</style>
<script>
  const given = ${quoted(videos)};
  let shown = ${quoted(first)}, playing = false, rate = 1;
  const failed = [], videos = {};
  for (const side of Object.keys(given)) {
    const video = document.createElement("video");
    video.muted = true; video.playsInline = true; video.preload = "auto";
    if (given[side].poster) video.poster = given[side].poster;
    video.src = given[side].src;
    video.classList.toggle("shown", side === shown);
    videos[side] = video;
    document.documentElement.append(video);
    video.addEventListener("error", () => { failed.push(side); delete videos[side]; start(); tell(); });
    video.addEventListener("loadedmetadata", tell);
    video.addEventListener("canplay", start);
    video.addEventListener("timeupdate", keepTogether);
    video.addEventListener("ended", () => { if (all().every((one) => one.ended)) playing = false; tell(); });
  }
  const all = () => Object.values(videos);
  const lead = () => all().sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];
  function start() {
    if (!playing) return;
    const waiting = all().filter((video) => !video.ended);
    if (waiting.some((video) => video.readyState < 3)) return;
    for (const video of waiting) { video.playbackRate = rate; video.play().catch(() => {}); }
  }
  function keepTogether() {
    const first = lead();
    if (!first) return;
    for (const video of all()) {
      const target = Math.min(first.currentTime, video.duration || 0);
      if (!video.ended && !video.seeking && Math.abs(video.currentTime - target) > 0.2) video.currentTime = target;
    }
    tell();
  }
  function tell() {
    const first = lead();
    const seen = videos[shown] || first;
    window.ReactNativeWebView.postMessage(JSON.stringify({
      time: first ? first.currentTime : 0,
      length: first ? first.duration || 0 : 0,
      ratio: seen && seen.videoHeight ? seen.videoWidth / seen.videoHeight : 0,
      playing, failed,
    }));
  }
  window.order = (order) => {
    if ("show" in order) {
      shown = order.show;
      for (const side of Object.keys(videos)) videos[side].classList.toggle("shown", side === shown);
    }
    if ("rate" in order) { rate = order.rate; for (const video of all()) video.playbackRate = rate; }
    if ("seek" in order) for (const video of all()) video.currentTime = Math.min(order.seek, video.duration || order.seek);
    if ("play" in order) {
      playing = order.play;
      const first = lead();
      if (playing && first && first.ended) for (const video of all()) video.currentTime = 0;
      if (playing) start(); else for (const video of all()) video.pause();
    }
    tell();
  };
</script>`;
