export function followColorScheme(root: HTMLElement, media: MediaQueryList) {
  root.classList.toggle("dark", media.matches);
  media.addEventListener("change", (event) => root.classList.toggle("dark", event.matches));
}
