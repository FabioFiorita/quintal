# Porcelain

Porcelain is where a person reviews a change that a coding agent wrote, with its proof beside the code and an alert for
what looks wrong. Answers and comments go back to that agent. Questions about the code, and every Git action except
Pull, are for the person's own agent.

- **The [server](server/src/app.ts) keeps each review whole**, except what Git has, with its pictures and videos, and
  serves the web app, which the Mac app carries inside it. Browsers, phones and the Mac app talk only to it. The [daemon](daemon/src/start.ts) runs where
  the code is. It holds its reviews in memory, and [sends every change](daemon/src/features/kept/kept.ts). It is the only
  one that writes them: the server passes each change on to it, so with the computer off a review can only be read.
- **Nothing of a review goes in a log**, and never the daemon's token.
- **Read [ACCESS.md](ACCESS.md) before you add a route or touch the door.** The daemon's token opens every file of every
  project, so it never goes in a query string, a log or what `daemon start` prints.
- **The first Porcelain runs beside this one.** Never touch `~/.porcelain` or `refs/porcelain/`. This one is in use too,
  in `~/.porcelain-v2-preview` on port 4921: give each run its own `PORCELAIN_DATA_DIR` and `PORCELAIN_PORT`.
- **Porcelain shows private code, and this repository is public.** Use made-up projects in tests and screenshots.
- **Write to a topic only through `changeTopic`** in the [store](daemon/src/store.ts). Any other write stays invisible
  until somebody reloads.
- **Apps and daemons update apart.** Add optional fields, and change `protocolVersion` only for a break.
- **The [site](site/src/components/home.astro) isn't published yet.** `released` in [i18n/src/site.ts](i18n/src/site.ts)
  turns its downloads on, and the first Porcelain's page is still at its address.
- **A linked computer costs money.** Cloudflare includes 1,000 tunnels and charges US$ 4.50 a month for each one after
  that, connected or not, so the [two for each account](server/src/features/computers/store.ts) are a limit on cost. An
  account's 2 GB of pictures and videos cost less than US$ 0.04 a month.
- **There is one way in: the account.** Don't offer Tailscale or another network to the person.
- **We draw code and diffs ourselves**, in [web/src/ui](web/src/ui). shadcn's Code Block can't open a comment under a
  line, mark words or split the view, and another viewer would bring its own styles.
- **Only Git's word counts** for what changed, moved or was merged, whatever an agent answers. Git can't show a rebase
  merge, so that review stays complete only while nobody adds commits to its branch. GitHub's answer, which the daemon
  asks of the person's own `gh`, only colours the pull request's number.
- **[Code samples](daemon/src/features/samples/samples.ts) aren't a file explorer.** They show the main checkout's last
  commit, and open only files that a sample names. Their comments stay on the device until the person copies them,
  because no agent is waiting for them. In a review they stay inside the change, comments go to its agent, and they are
  read only when the person asks, because the surprises already use the person's agent.
- **Only the agent and account chosen for a project may read its code**, because another account could be the wrong
  company's. Until the person chooses, in the project's first review, no agent of ours runs there. Whatever runs one takes
  the agent, model and effort from the project and its environment from
  [agent-folders.ts](daemon/src/agent-folders.ts), and says so instead of trying another. A message still goes to the
  chat that wrote the review. The person types the folder: Porcelain never looks for accounts on the computer.
- **The agent that built a change writes its review**, never one of ours. `porcelain guide` tells it what a good review
  has, as advice: Porcelain accepts any number of steps in any order. What we check ourselves is only that Git agrees
  with a quick step, and that a fresh agent finds no surprise. That agent also checks what the builder claims, and the
  person sees a claim only when it's wrong, as one more surprise. Each surprise goes to the builder's chat for its
  opinion, and it changes no code until the person asks. Improve the guide from what the person comments, and keep every
  request to an agent out of the person's repository.
- **Measure a change to an agent's prompt**, such as the [surprises](daemon/src/features/repository/surprises.ts), on a
  made-up change with planted mistakes and on real merged ones without any. One useless line costs the person's trust.
- **Other tools surprise.** `codex queue` succeeds even when no thread woke. `cloudflared` reads the person's own
  settings unless it gets a file. A Claude Code session may hold a message until the person allows it
  (`crossSessionInbound`): Porcelain says so and changes no setting.
