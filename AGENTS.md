# Quintal

Quintal builds Tastik and Capshug. This file holds only what the code, checks and skills can't tell you. Each product's identity and traps are in its own `apps/<product>/AGENTS.md`.

- **The code is public**, under the PolyForm Strict License. Secrets, credentials and private notes stay out of it.
- **The owner approves** each production release once, store publication, domain changes and anything destructive.
- **Questions only the owner can answer** go in the PR's "Open questions" with a recommendation. That includes a new tool, vendor, style or structure shared by both products.
- **Other agents are working here.** Use your own worktree, ports and data, and give each simulator or emulator to one run at a time.
- **A change reaches every surface it affects**: web, mobile, desktop, server and marketing site, in English and Brazilian Portuguese.
- **Code moves to `packages/`** only when a second product needs it. It takes each product's wording and settings as options, as in `packages/auth/`.
- **Resend is for production**, and its small daily limit counts received email too. Test sign-up, resets and invitations on a local or development server, which [keeps its emails for you to read](.agents/skills/verify-mobile/SKILL.md#email-on-the-development-servers). Use Resend only to check delivery itself.
- **Social posts and videos** are made in `tooling/studio`; its `AGENTS.md` says where the files, captions and rules are.
- **A well-known library** needs no approval: add it to the catalog in `pnpm-workspace.yaml` and give the reason in the PR. One that does the same job as a library the repo uses is an open question.

## Proof

Run the tests you touched, then `pnpm check:changed`. CI runs the rest.

Drive the changed journey in the real app with its verify skill, and attach a recording or screenshot with `gh pr create --attach '<file>#<alt>'` (videos take no `#alt`). A mobile change merges only with that proof. Prove business logic with server or client tests, and check shared mobile behavior on the Android emulator, before a release too. Use an iOS Simulator only for the part that exists only on iOS, which the verify-mobile skill lists. Needing it for one check never moves the others there: the Mac that runs it is easily overloaded.
