# Porcelain

Porcelain is where a person reviews a change that a coding agent wrote, with its proof beside the code and an alert for
what looks wrong. Answers and comments go back to that agent. Questions about the code, and every Git action except
Pull, are for the person's own agent.

- **A review lives only on the person's computer**, in the daemon's SQLite file, with its pictures and videos beside it.
  The server knows each review's id and version, joins the lists of the account's computers and passes every question on,
  so with the computer off nothing new opens. It serves the web app, which the Mac app carries inside it. Browsers,
  phones and the Mac app talk only to it. The daemon runs where the code is, and is the only one that writes a review.
- **Pictures, videos and briefings are shown from copies in the server's bucket**, because Cloudflare's free plan doesn't
  let video through its tunnel. A rule on each bucket deletes a copy after a day, and the computer sends
  it again when somebody opens it. Nothing on the computer depends on a copy.
- **The daemon uses Drizzle's release candidate**, from its own catalog, because only that one drives Node's SQLite. The
  servers stay on the stable version. Write each change to its tables as a migration, with
  `pnpm --filter @porcelain/daemon db:generate`: people's reviews are in that file, and there is no other copy.
- **Nothing of a review goes in a log.**
- **Read [ACCESS.md](ACCESS.md) before you add a route or touch the door.** The daemon's token opens every file of every
  project, so it never goes in a query string, a log or what `daemon start` prints.
- **The owner uses Porcelain on this machine**, and one run by hand takes the same folder and port. Give each run its own
  `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT`.
- **Porcelain shows private code, and this repository is public.** Use made-up projects in tests and screenshots.
- **Apps and daemons update apart.** Add optional fields, and change `protocolVersion` only for a break.
- **The site is live before the apps are.** `released` turns its downloads on and `androidReleased` adds Google Play. Sign in always shows, because the web app is open to everyone.
- **A linked computer costs money.** Cloudflare includes 1,000 tunnels and charges US$ 4.50 a month for each one after
  that, connected or not, so the two for each account are a limit on cost.
- **There is one way in: the account.** Don't offer Tailscale or another network to the person.
- **We draw code and diffs ourselves.** shadcn's Code Block can't open a comment under a
  line, mark words or split the view, and another viewer would bring its own styles.
- **Only Git's word counts** for what changed, moved or was merged, whatever an agent answers. Git can't show a rebase
  merge, so that review stays complete only while nobody adds commits to its branch. GitHub's answer, which the daemon
  asks of the person's own `gh`, only colours the pull request's number.
- **Code opens any file of a project**, as it is in the main checkout now. What Git ignores isn't listed and doesn't
  open, in a review either, `.env` included, and nothing says so. A file that Git tracks shows normally.
- **Files starts with the code in open reviews.** Git's changed files say which apps and libraries those are, never an
  agent. Archiving a review takes its folders away, and a project that is a single app has none.
- **Patterns are the project's, never a change's**, because the steps of a review already say what to read first. An agent
  sorts one part's files by how each does the same job, and the daemon counts them itself and drops what the code
  doesn't show. They show the main checkout's last commit, and open only files that a pattern names.
- **Patterns run only when the person asks**, because one part takes minutes and is paid for. Listing the places to look is
  cheap, so a project's settings can let it run by itself, at most once a month.
- **Start thread uses T3 Code's own command line**, with the project's agent and account, and the button isn't there when
  T3 Code has no thread of that account to copy the settings from. A thread that changes code gets its own worktree.
- **Only the agent and account chosen for a project may read its code**, because another account could be the wrong
  company's. Until the person chooses, in the project's first review, no agent of ours runs there. Whatever runs one takes
  the agent, its model, effort and account folder from the project, and says so instead of trying another. A message still goes to the
  chat that wrote the review. The person types the folder: Porcelain never looks for accounts on the computer.
- **The agent that built a change writes its review**, never one of ours. `porcelain guide` tells it what a good review
  has, as advice: Porcelain accepts any number of steps in any order. What we check ourselves is only that Git agrees
  with a quick step, and that a fresh agent finds no surprise. That agent also checks what the builder claims, and the
  person sees a claim only when it's wrong, as one more surprise. Each surprise goes to the builder's chat for its
  opinion, and it changes no code until the person asks. Improve the guide from what the person comments, and keep every
  request to an agent out of the person's repository.
- **Measure a change to an agent's prompt.** For the surprises, run Porcelain's
  [`real-ai`](../../.agents/skills/verify/server.md#porcelains-alerts) twice before and twice after, then look at real
  merged changes without mistakes. One useless line costs the person's trust.
- **Other tools surprise.** `codex queue` succeeds even when no thread woke. `cloudflared` reads the person's own
  settings unless it gets a file. A Claude Code session may hold a message until the person allows it
  (`crossSessionInbound`): Porcelain says so and changes no setting.
