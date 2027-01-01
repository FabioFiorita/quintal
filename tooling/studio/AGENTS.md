# Studio

Videos and pictures for Tastik's and Capshug's social posts, made with Remotion. `src/example.tsx` renders
as it is and shows the brands, the phone and the voice together. These are starting points: change them,
replace them or use another tool when that makes a better post.

- **What the repository doesn't hold:** recordings, voices, music and finished posts are in the owner's Google
  Drive, under `Quintal/Media` and `Quintal/Posts`. Captions, dates and the rules for posts are in the owner's
  Notion, on the "Quintal" page. Git ignores `public/` (except the example) and `out/`.
- **Voice:** made only with the ElevenLabs connector, never with an API key. Write one sentence per line.
  `node src/voice.ts <script.txt>` prints the text to send to `creative_generate_speech`: voice Scheila
  (`cyD08lEy76q03ER1jZ7y`), model `eleven_v4`, `language_code` `pt` and `generations_count` 1, because each take
  is charged. Save the audio as `public/<name>.mp3`, then pass the `words` list from
  `creative_get_flow_run_status` on standard input to `node src/voice.ts <script.txt> <name>`, which writes
  the times of each sentence. It needs `ffmpeg`. The plan has a fixed number of credits a month, shared by both
  products, so settle the text first.
- **How names are said** is in `src/voice.ts`. The voice gets both product names wrong when they are sent as
  written, so transcribe a narration with a new name in it before using it. Put the audio back on the flow with
  `creative_attach_reference_file` and transcribe that: transcribing the speech node only repeats the text sent.
- **Render a video with `pnpm --filter @quintal/studio render <composition> <output>`**, which takes its turn with the
  machine's other heavy builds.
- **Only the owner publishes.**
