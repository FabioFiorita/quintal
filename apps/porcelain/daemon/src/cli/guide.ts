export const guide = (command: string, topic: string | undefined) => {
  const id = topic ?? "<review>";
  const start = topic
    ? ""
    : `
0. **Start the review**, from the folder of the change. It prints the review's id, for the commands below.

   \`${command} topic upsert --slug <short-name> --title "<the change in a few words>" --draft [--pr <number> --pr-url <address>]\`
`;
  return `# The review of your own change

A person reviews this change in Porcelain, often on a phone and with little time. You built it, so you know what was
agreed, what is routine and what needs their eyes. Porcelain shows the diff itself. Tell what the diff can't.

This is advice. How you organize the review is up to you: how many steps it has, what they are called, what you leave out.
You know this change already, so open only what you need to check a fact or a line number.

## What makes it good

1. **It starts from what you agreed.** What the person asked for in their own words, what the two of you settled on the
   way, and where the result came out different.
2. **Quick steps come first**: moved files, deleted code, docs, generated files, and every test, also the tests of the
   real change. One step for each kind of thing, marked \`"quick": true\`, with a summary that says what every file in it
   is, such as "These only moved from app/ to features/, and their imports follow." The person ticks them off, sees
   progress, and has only the real change left. Nothing that changes how something works belongs here. Porcelain asks
   Git, and opens any file whose code changed.
3. **Then the real change, one step for each result**, the riskiest first. The title names the behavior: "Keep the seat
   while the bank is slow", never "Update checkout" or a folder. The summary says how it worked before and how it works
   now, in up to 500 characters. \`core\` has the one to five files to open first, and \`repeats\` the ones that only
   follow. A step that needs a longer summary is two steps, or has details that belong in the page or the proof.
4. **A page explains it.** Someone who reads only that page knows what people had, what they have now and how it works.
   Show it: the screens side by side, a drawing of what happens in which order, a table of the cases, or something small
   to press. Every change that does something new or different deserves one. Skip it only when one or two steps already
   say it all.
5. **It shows proof.** Before and after pictures or a recording of what people see, and the numbers that moved. In the
   summary of each step, one line says what you checked and what nobody did.
6. **It ends with what needs the person**: decisions still open, and whatever is hard to undo, such as saved data,
   money, messages to people, permissions and public names. Give each one your own recommendation.

Write for someone who knows the product and hasn't seen this code: short, plain sentences, in the language you two
speak. A small change needs one or two steps and nothing else. Leave out praise, file counts, and anything you didn't
check yourself.

## How to save it

Keep the files you write for this outside the repository. Every command can run again, and replaces what it saved.
${start}
1. **Why, what, and the request.** In request.md, copy the person's words, then what you two settled later. A fresh agent
   compares the change with it, and reports whatever nobody asked for.

   \`${command} topic upsert --topic ${id} --draft --title "<the change in a few plain words>" --why "<one sentence: what was wrong or missing>" --now "<one sentence: what is different for people>" --asked request.md\`

2. **Proof**, when there is something to see or to count.

   \`${command} evidence add --topic ${id} --from-json evidence.json\`

   \`\`\`json
   [
     { "id": "slow-bank", "kind": "picture", "title": "Paying while the bank is slow",
       "before": { "path": "/tmp/before.png" }, "after": { "path": "/tmp/after.png" } },
     { "id": "attempts", "kind": "metric", "title": "Attempts for one payment",
       "metric": { "before": "5", "after": "3", "delta": "2 fewer" } }
   ]
   \`\`\`

   A recording has the kind \`video\`. A new screen has only an \`after\`.

3. **Claims**, up to five: what has to be true for this to be safe to merge, each with the lines that prove it. Porcelain
   has another agent check each one in the code, and the person only sees the ones that turn out wrong. They never read
   the rest, so what they should know goes in the summary of its step.

   \`${command} claim add --topic ${id} --from-json claims.json\`

   \`\`\`json
   [
     { "id": "one-charge", "title": "Nobody is charged twice",
       "statement": "Every attempt for one order uses the same key, so the bank charges it once.",
       "citations": [{ "path": "src/payments/retry.ts", "startLine": 12, "endLine": 14 }] }
   ]
   \`\`\`

4. **The steps**, in the order to read them. Paths are from the root of the repository, and a moved file goes by its new
   path. \`evidence\` puts a step's proof beside it.

   \`${command} groups set --topic ${id} --from-json steps.json\`

   \`\`\`json
   [
     { "title": "Move the payment files to features/", "quick": true,
       "summary": "They only moved, and their imports follow.",
       "sections": [
         { "title": "Moved files", "repeats": ["src/features/payments/retry.ts"] },
         { "title": "Their tests", "repeats": ["src/features/payments/retry.test.ts"] }
       ] },
     { "title": "Keep the seat while the bank is slow",
       "summary": "A failed payment used to release the seat. Now it stays held while the payment is tried again.",
       "core": ["src/checkout/checkout.ts"], "repeats": ["src/seats/hold.ts"],
       "supporting": ["src/checkout/index.ts"], "evidence": ["slow-bank"] }
   ]
   \`\`\`

   It answers with the files that no step has (\`other\`), the ones Git doesn't know (\`ignored\`), and the ones in a quick
   step whose code changed (\`edited\`). Move those to the step they belong to, and send the steps again.

5. **Open decisions**, each with the answer you would pick.

   \`${command} questions ask --topic ${id} --question "<one decision>" --answer "<one way>" --answer "<another>" --recommend "<one of them>"\`

   When it's about a piece of the code, add \`--at <path>:<first line>-<last line>\`, so the question stands on those lines
   where the person reads them.

6. **The page that explains it.** The person reads it beside the steps, before any code: the result in one sentence, then
   before and after, then how it works.

   \`${command} explainer set --topic ${id} --file index.html --asset-dir <folder>\`

   Write a whole HTML document, with no colors, fonts or text sizes of your own: Porcelain brings the look, in light and
   dark, from a phone to a wide screen. Headings, paragraphs, lists, tables, \`figure\`, \`details\`, \`pre\`, buttons and form
   fields are already dressed. It also has these:

   - \`<div class="sides">\` puts what is inside side by side, and one under the other on a phone.
   - \`<div class="card">\` frames one thing, such as a case or something to press.
   - \`class="good"\` and \`class="bad"\` color a card, a table cell or a \`span\`.
   - A button with \`aria-pressed="true"\` is the chosen one.
   - A drawing in SVG uses \`currentColor\`, \`var(--soft)\`, \`var(--line)\`, \`var(--raised)\`, \`var(--good)\` and \`var(--bad)\`, so
     it follows light and dark. Give it a \`viewBox\` about 320 wide, \`font-size="13"\` and a \`max-width\`, so its words
     read well on a phone and don't grow on a wide screen.

   Write your own CSS only for the layout of something those don't cover. How the product itself looks belongs in pictures
   of it. Pictures and scripts go in that folder, with relative addresses, because
   the page can't reach the internet.

7. **Hand it over.** Without \`--draft\`, the review is ready and waits for the person. It prints \`reviewUrl\`, the address
   to give them.

   \`${command} topic upsert --topic ${id}\`

   A fresh agent then compares the change with the request, and checks your claims. What it finds comes to this chat
   after a few minutes, and the message says how to answer. Give your opinion on each, and change no code for it until
   the person asks.

Leave the review open after that. When the person comments or approves, you get a message that says how to answer.
`;
};
