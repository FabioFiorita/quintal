const words = {
  en: "This video stays on the computer where it was recorded. Open the review there to watch it.",
  pt: "Este vídeo fica no computador onde foi gravado. Abra a revisão lá para assistir.",
};

const saidWhereItFails = `<script>
  addEventListener("error", ({ target }) => {
    const player = target instanceof Element && target.closest("video, audio");
    if (!player) return;
    const note = document.createElement("p");
    note.setAttribute("role", "note");
    note.style.cssText = "padding:1em;border:1px solid;border-radius:.5em";
    note.textContent = ${JSON.stringify(words)}[navigator.language.startsWith("pt") ? "pt" : "en"];
    player.replaceWith(note);
  }, true);
</script>`;

export async function sayVideosStay(answered: Response) {
  const html = await answered.text();
  const start = /<head(?:\s[^>]*)?>/i.exec(html) ?? /<!doctype[^>]*>/i.exec(html);
  const at = start ? start.index + start[0].length : 0;
  const headers = new Headers(answered.headers);
  headers.delete("content-length");
  return new Response(html.slice(0, at) + saidWhereItFails + html.slice(at), {
    status: answered.status,
    headers,
  });
}
