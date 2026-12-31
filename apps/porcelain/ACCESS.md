# How a review is reached, and how someone could get in

The account server keeps the reviews of private code. The code itself stays on the person's computer, which answers the
server at an address of its own, `porcelain-computer-<26 random characters>.fabiofiorita.com`, or `porcelain-dev-…` on the
development server.

```text
browser, phone, Mac app ── signed in ──▶ account server ── what only needs reading ──▶ its database and bucket
                                              │
                                              └── what needs Git, an agent or a change ──▶ Cloudflare Tunnel ──▶ door ──▶ daemon
daemon ── its own secret ──▶ account server: every change, picture and video
```

1. A person runs `link` on a computer and approves it in the browser. The server gives the computer a secret and a
   tunnel, and each of the two learns the key of its [door](daemon/src/features/door/routes.ts).
2. The person's devices only know the account server. It answers reviews from its own database.
3. Whatever needs the computer goes through the tunnel with a [signed pass](server/src/keys.ts) for that one computer,
   which lasts a minute. The door checks the pass on every request, and trusts neither the tunnel nor its address.
4. The daemon's token opens its local address, for the command line and the Mac app. It never leaves the computer.

## Ways in, and what stops each

| Someone who…                                        | is stopped by                                                                                                                                              | tested in                                                                                                                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| finds a computer's address                          | The door answers only the server's signed pass, for its own name                                                                                           | [door.spec.ts](daemon/src/features/door/door.spec.ts), "only the account server opens the door"                                                                       |
| wants more of the computer than the app needs       | The door has a list of routes. Whatever only the command line uses stays on the computer                                                                   | door.spec.ts, "every route of the daemon"                                                                                                                             |
| signs in with another account                       | Every question names the account, and another's computer or review doesn't exist                                                                           | [app.spec.ts](server/src/app.spec.ts) and [reviews.spec.ts](server/src/reviews.spec.ts), "another account"                                                            |
| runs another site                                   | `SameSite` cookies, answers across origins only for the Mac app's own pages, and `Origin` on every change                                                  | app.spec.ts, "another site can't change anything"                                                                                                                     |
| creates an account to link a computer               | Only a confirmed email in `COMPUTER_OWNERS` can approve                                                                                                    | app.spec.ts, "only the accounts on the list"                                                                                                                          |
| approves someone else's link first                  | Approval works once, and the command line prints which account has the computer                                                                            | app.spec.ts, "a link is approved once"                                                                                                                                |
| puts the pages in a frame, or a link that goes away | `frame-ancestors 'none'` in [`_headers`](web/public/_headers), and a sign-in returns only to Porcelain's pages                                             | [return-to.spec.ts](../../packages/web/src/web/return-to.spec.ts)                                                                                                     |
| has the address of a picture or a video             | It plays only for that review, and until the person signs out                                                                                              | reviews.spec.ts, "files play by ticket"                                                                                                                               |
| writes a harmful explainer                          | The page stays in its sandbox. The address it can see opens one review's files                                                                             | [app.spec.ts](web/testing/app.spec.ts) checks the sandbox                                                                                                             |
| finds a phone, or gets one that somebody else had   | A notification carries the review's title, and no project or code. A phone hears only while its session is signed in, and for whoever signed in on it last | [notifications.spec.ts](server/src/notifications.spec.ts)                                                                                                             |
| wants the Mac app's window on a page of their own   | The window opens only the pages inside the app, and only they may ask the app for something                                                                | [answers.spec.ts](../../packages/desktop/src/main/answers.spec.ts) and Tastik's [window.spec.ts](../tastik/desktop/testing/window.spec.ts), which has the same window |
| copies the Mac app's or the phone's files           | The session is encrypted with a key in the Keychain or the Keystore                                                                                        | checked by hand                                                                                                                                                       |
| wants the person's Claude or Codex account          | The server and the apps get only its email and an id. Its folder and its sign-in stay on the computer                                                      | [agent-accounts.spec.ts](daemon/src/agent-accounts.spec.ts), "a project with a chosen account"                                                                        |
| reads the server's database without its secrets     | It holds hashes of secrets and codes. The reviews in it can be read                                                                                        | app.spec.ts, "the database holds no secret"                                                                                                                           |

## What is left

- **The server can read every review**, and so can whoever controls that Worker, its database, its bucket or the
  Cloudflare account. With its keys they can also ask a linked computer for the code of its projects.
- **A signed-in browser, Mac app or phone is the key.** Somebody with the person's unlocked phone, or their password,
  reads the reviews. "Sign out other devices" ends it.
- **The Worker's Cloudflare token can change the domain's DNS.** It is limited to that domain and to tunnels.
- **Another site under the same domain could replace the sign-in cookie**, because the shared sign-in uses `__Secure-`,
  not `__Host-`. The person would then be in somebody else's account, with none of their own reviews. The approval page
  and the command line both name the account.
- **Approving a stranger's link** puts the stranger's reviews in the owner's account. The approval page says to continue
  only after running the command.

## Seeing it work

`pnpm --filter @porcelain/web start:testing` runs the server, a linked computer and made-up projects on this machine. `pnpm --filter @porcelain/server dev` runs the server alone, with a local
database. A computer linked to that one also needs a Cloudflare token in `TUNNEL_API_TOKEN`, `COMPUTER_OWNERS=everyone`
and `PORCELAIN_ACCOUNT_URL`, with its own `PORCELAIN_DATA_DIR`.

## When a route is added to the daemon

`door.spec.ts` fails until the route is on one of the lists. Add it to `reachable` in the door only when the app needs
it. A route that writes files, runs commands or changes the account stays on the computer.
