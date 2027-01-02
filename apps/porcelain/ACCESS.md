# How a review is reached, and how someone could get in

Private code and its reviews stay on the person's computer. It answers the account server at an address of its own,
`porcelain-computer-<26 random characters>.fabiofiorita.com`, or `porcelain-preview-…` on Preview's server.

```text
browser, phone, Mac app ── signed in ──▶ account server ── reviews, code, changes ──▶ Cloudflare Tunnel ──▶ door ──▶ daemon
                                              │
                                              └── pictures, videos, briefings ──▶ copies in its bucket, for up to two days
daemon ── its own secret ──▶ account server: which reviews there are, what waits for the person, and the copies
```

1. A person runs `link` on a computer and approves it in the browser. The server gives the computer a secret and a
   tunnel, and each of the two learns the key of its door.
2. The person's devices only know the account server. It knows which computer has which review, by id and version.
3. A question goes through the tunnel with a signed pass for that one computer,
   which lasts a minute. The door checks the pass on every request, and trusts neither the tunnel nor its address.
4. The daemon's token opens its local address, for the command line and the Mac app. It never leaves the computer.

## Ways in, and what stops each

Each has a test, except the copied files, which are checked by hand.

| Someone who…                                        | is stopped by                                                                                                                                              |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| finds a computer's address                          | The door answers only the server's signed pass, for its own name                                                                                           |
| wants more of the computer than the app needs       | The door has a list of routes. Whatever only the command line uses stays on the computer                                                                   |
| wants a secret from a project's files               | Code and reviews open only what Git doesn't ignore, so an ignored `.env` isn't there                                                                       |
| signs in with another account                       | Every question names the account, and another's computer or review doesn't exist                                                                           |
| runs another site                                   | `SameSite` cookies, answers across origins only for the Mac app's own pages, and `Origin` on every change                                                  |
| creates an account to link a computer               | A confirmed email and two computers for each account. Before the launch, `COMPUTER_OWNERS` also lists who can approve                                      |
| approves someone else's link first                  | Approval works once, and the command line prints which account has the computer                                                                            |
| puts the pages in a frame, or a link that goes away | `frame-ancestors 'none'`, and a sign-in returns only to Porcelain's pages                                                                                  |
| has the address of a picture or a video             | It plays only for that review, and until the person signs out                                                                                              |
| writes a harmful explainer                          | The page stays in its sandbox. The address it can see opens one review's files                                                                             |
| finds a phone, or gets one that somebody else had   | A notification carries the review's title, and no project or code. A phone hears only while its session is signed in, and for whoever signed in on it last |
| wants the Mac app's window on a page of their own   | The window opens only the pages inside the app, and only they may ask the app for something                                                                |
| copies the Mac app's or the phone's files           | The session is encrypted with a key in the Keychain or the Keystore                                                                                        |
| wants the person's Claude or Codex account          | The server and the apps get only the name of the folder that the person typed, or `~/.claude` or `~/.codex`. What is in it stays on the computer           |
| reads the server's database without its secrets     | It holds hashes of secrets and codes, and no title or text of a review                                                                                     |

## What is left

- **The server sees what it passes on**, and the copies in its bucket. Whoever controls that Worker or the Cloudflare
  account can also ask a linked computer for its reviews and for the code of its projects.
- **A signed-in app can put an agent to work.** Start thread sends the text that the person wrote to a new thread in T3
  Code on the computer, as a comment already goes to the chat that wrote a review. The agent and account are always the
  project's, and the app can't name others, a folder or a command.
- **A notification carries the review's title** through Expo, Apple and Google.
- **Whoever reads the computer's disk reads its reviews.** They are in the daemon's folder, which only that user opens.
- **A signed-in browser, Mac app or phone is the key.** Somebody with the person's unlocked phone, or their password,
  reads the reviews. "Sign out other devices" ends it.
- **The Worker's Cloudflare token can change the domain's DNS.** It is limited to that domain and to tunnels.
- **Another site under the same domain could replace the sign-in cookie**, because the shared sign-in uses `__Secure-`,
  not `__Host-`. The person would then be in somebody else's account, with none of their own reviews. The approval page
  and the command line both name the account.
- **Approving a stranger's link** shows the stranger's reviews in the owner's account. The approval page says to continue
  only after running the command.

## Seeing it work

`pnpm --filter @porcelain/web start:testing` runs the server, a linked computer and made-up projects on this machine. `pnpm --filter @porcelain/server dev` runs the server alone, with a local
database. A computer linked to that one also needs a Cloudflare token in `TUNNEL_API_TOKEN`, `COMPUTER_OWNERS=everyone`
and `PORCELAIN_ACCOUNT_URL`, with its own `PORCELAIN_DATA_DIR`.

The link command that the apps show installs the npm program, which links to production. To link a computer to Preview,
run `node apps/porcelain/daemon/src/cli.ts link` in this repository.

## When a route is added to the daemon

A test fails until the route is on one of the door's lists. Make it reachable only when the app needs
it. A route that writes files, runs commands or changes the account stays on the computer.
