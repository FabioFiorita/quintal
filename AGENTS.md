# Quintal

Quintal builds Tastik, Capshug and Porcelain. This file holds only what the code, checks and skills can't tell you. Each product's identity and traps are in its own `apps/<product>/AGENTS.md`.

- **The code is public**, under the PolyForm Strict License. Secrets, credentials and private notes stay out of it.
- **No comments, in any language.** The next agent copies them, and they excuse workarounds. Use a name, a type or a test, and tell the story of a change in its pull request.
- **The owner approves** each production release once, store publication, domain changes and anything destructive. A phone
  update over the air [needs no approval](.agents/skills/release/SKILL.md#approval): prove it yourself and send it.
- **Any change to a phone app's native code, Swift included, stops updates over the air** until people have a new App Store build. Say so before you start, and keep it in its own pull request.
- **Questions only the owner can answer** go in the PR's "Open questions" with a recommendation. That includes a new tool, vendor, style or structure shared by the products.
- **Other agents are working here.** Use your own worktree, ports and data, and give each simulator or emulator to one run at a time.
- **A change reaches every surface it affects**: web, mobile, desktop, server and marketing site, in English and Brazilian Portuguese.
- **Code moves to `packages/`** only when a second product needs it. A product's name, words and settings come in as options, as in `packages/auth/`.
- **Write only the code that is the product.** Everything else comes from a library: first one the repo uses, such as shadcn's components, TanStack Form and TanStack Query, then a well-known one. That one needs no approval: add it to the catalog in `pnpm-workspace.yaml` and give the reason in the PR. One that does the same job as a library the repo uses is an open question.
- **Few bugs are worth code**, because every special case stays forever. Fix what someone meets in ordinary use, when it gives a wrong result or leaves them stuck. If it takes one unusual thing, fix it only when it does silent harm (leaked data, a wrong dose or charge, lost data) and the fix adds no screen, table or setting. If it takes two, write no code or test for it. When a person sees that something failed, the general error with "Try again" is enough. Anything else waits for a support message.
- **Tests and development builds run the real server**, in a [sandbox](packages/sandbox) with a database in memory. Only outside services are pretend: payments, email, push, the AI and Apple's and Google's sign-in. Never write a second version of our own server, and show a slow or failed answer by delaying or breaking the real one's.
- **Resend is for production**, and its small daily limit counts received email too. Test sign-up, resets and invitations on a local server or Preview's, which [keeps its emails for you to read](.agents/skills/verify/mobile.md#email-on-previews-servers).

## Proof

Run the tests you touched, then `pnpm check:changed`. CI runs the rest.

Use the changed journey in the real app with the `verify` skill, and look at each changed screen in both languages, light and dark. Attach a recording or screenshot with `gh pr create --attach '<file>#<alt>'` (videos take no `#alt`): a mobile change merges only with one. Prove business logic with server or client tests, and use it through the real API. A stand-in is never the last check of what it replaces: a change to what the AI reads or answers merges only after the real model's `real-ai` run. Check phones on the Android emulator, before a release too. An iOS Simulator is only for what exists only on iOS, because the Mac that runs it is easily overloaded.
