# Studio

Videos and pictures for Tastik's and Capshug's social posts, made with Remotion. `src/example.tsx` renders
as it is and shows the brands, the phone and the voice together. These are starting points: change them,
replace them or use another tool when that makes a better post.

- **What the repository doesn't hold:** recordings, voices, music and finished posts are in the owner's Google
  Drive, under `Quintal/Media` and `Quintal/Posts`. Captions, dates and the rules for posts are in the owner's
  Notion, on the "Quintal" page. Git ignores `public/` (except the example) and `out/`.
- **Voice:** `node src/voice.ts <script.txt> <name>` reads one sentence per line, takes the ElevenLabs key on
  standard input and writes `public/<name>.mp3` with the times of each sentence. The plan has a fixed number of
  characters a month, shared by both products, so settle the text first. It needs `ffmpeg`.
- **How names are said** is in `src/voice.ts`. The voice gets both product names wrong when they are sent as
  written, so transcribe a narration with a new name in it before using it.
- **Rendering takes most of the machine's memory.** Run one at a time.
- **Only the owner publishes.**
