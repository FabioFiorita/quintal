# How a computer is reached from away, and how someone could get in

A linked computer answers at its own address, `porcelain-dev-<26 random characters>.fabiofiorita.com`. That address is
public, and private code is behind it. So the daemon trusts neither the tunnel nor the address: it checks every request
itself, in its [door](daemon/src/features/door/routes.ts).

```text
browser ── signs in, asks to open ──▶ account server          (holds accounts, computers, tunnels)
browser ── one-use code ──▶ Cloudflare Tunnel ──▶ door ──▶ daemon
                                                   └── "is this visit still open?" ──▶ account server
```

1. The account server gives a signed-in browser a code that works once, within a minute, on one computer.
2. The browser gives it to the computer's door. The daemon trades it, with its own secret, for a visit.
3. The door answers with a cookie: the visit and a signature made with the daemon's token, which stays on the computer.
4. On every request the door checks the signature, then asks the account server whether that visit is still open. No
   answer means no access.

## The Mac app

Its window is one more browser. **Sign in** leaves the app's own page for the account's, and from there the window goes
through the door like any other visit. The main process holds no code, cookie or session: it only decides
[where the window may go](desktop/src/account-window.ts) and remembers the address of the last computer, to open it next
time. When that address doesn't answer, the app shows its own page with "Try again", which starts from the account.

## The phone app

It has no window to hold cookies, so it does by hand what a browser does: it signs in on the account server, asks for a
code, gives it to the door, and [sends the visit back with each request](mobile/src/visit.ts), with the `Origin` that
the door asks for. The door has no rule of its own for the phone.

The phone keeps the account's session in the Keychain or Android's Keystore, with the id and address of the last
computer. The visit stays in memory only: the app asks for a new one when it starts, and once when the door says that
the visit ended. When the account answers that the session ended, the app forgets it and asks for a new sign-in.

## Ways in, and what stops each

| Someone who…                                                         | is stopped by                                                                                                              | tested in                                                                              |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| finds the address                                                    | The door gives the app's public files and nothing else without a visit                                                     | [door.spec.ts](daemon/src/features/door/door.spec.ts), "nobody passes without a visit" |
| has the daemon's token or a local session                            | The door never reads the `Authorization` header or the local cookie                                                        | same test                                                                              |
| forges or changes a visit cookie                                     | The signature needs the daemon's token, and is checked before anything is asked                                            | same test                                                                              |
| steals a code from an address                                        | It works once, for a minute, on that computer only, and it follows a `#`, so no server or log receives it with a page      | [app.spec.ts](server/src/app.spec.ts), "a visit's code works once"                     |
| runs another site, also one under the same domain                    | `SameSite=Strict`, no cross-origin answers, `Sec-Fetch-Site`, and `Origin` on every change                                 | door.spec.ts, "another site can't use the person's visit"                              |
| points a name of their own at the door, or reaches its local port    | The door answers only for the computer's own name and still asks for a visit                                               | door.spec.ts, "it answers only for its own name"                                       |
| listens on plain HTTP                                                | A redirect before anything is read, `Secure` cookies and HSTS                                                              | same test                                                                              |
| has a visit and wants more than the review screen                    | The door has a list of routes. Whatever only the command line uses stays on the computer                                   | door.spec.ts, "every route of the daemon is either open to a visit or stays"           |
| signs in with another account                                        | Every question names the account, and another's computer doesn't exist                                                     | app.spec.ts, "an account can't see, open or remove another's computer"                 |
| creates an account to link a computer to the owner's domain          | Only the emails in `COMPUTER_OWNERS` can approve                                                                           | app.spec.ts, "only the accounts on the list"                                           |
| approves someone else's link first                                   | The command line prints which account has the computer, and approval works once                                            | app.spec.ts, "a link is approved once"                                                 |
| puts the account pages in a frame, or a link that returns elsewhere  | `frame-ancestors 'none'` in [`_headers`](web/account/public/_headers), and a sign-in returns only to Porcelain's own pages | [return-to.spec.ts](web/src/account/return-to.spec.ts)                                 |
| writes the page of a computer the Mac app opened                     | That page is a website to the app: it gets no function of the app, and can't reach this computer's daemon or its settings  | [window.spec.ts](desktop/testing/window.spec.ts), "signs in once"                      |
| wants the Mac app's window on a page of their own                    | The window opens only the account and the computer the account sent it to. Any other link goes to the browser              | [account-window.spec.ts](desktop/testing/account-window.spec.ts)                       |
| copies the Mac app's files                                           | The cookies are encrypted with a key in the Keychain                                                                       | [electron-builder.json](desktop/electron-builder.json), checked by hand                |
| copies the phone app's files                                         | The session is in the Keychain or the Keystore, and the visit is never written                                             | [kept.ts](mobile/src/kept.ts), checked by hand                                         |
| still has a browser open after sign-out, a new password or a removal | The visit goes with the session or the computer, and every request and live event asks                                     | app.spec.ts, "signing out ends"; door.spec.ts, "live news stops"                       |
| reads the account server's database                                  | It holds hashes of secrets and codes, and no project, path or review                                                       | app.spec.ts, "the database holds no secret"                                            |
| has the address of a video                                           | It plays only while the visit in it is open, on that visit's computer, with the right key                                  | app.spec.ts, "a video plays"; door.spec.ts, "a visit reads and decides"                |
| writes a harmful explainer                                           | The page stays in its sandbox. The address it can see opens one topic's media, for as long as the visit lives              | door.spec.ts, "a visit reads and decides"                                              |

## Reviews on the account server

The server can keep a computer's reviews, with their pictures and videos, until the review is deleted. What needs Git or
an agent it passes on to the computer, with a [key for that one computer](server/src/keys.ts) that lasts a minute. No
daemon sends a review yet, so the visits above stay the only way in. [reviews.spec.ts](server/src/reviews.spec.ts) tests
that another account or computer can't read, change or delete one, and that files stop playing after sign-out.

## The bucket for videos

It needs one rule, set when it is made:
`wrangler r2 bucket lifecycle add porcelain-development-clips day --expire-days 1`.

## What is left

- **Cloudflare ends the encryption**, so it could read what passes, like for any site behind it.
- **A signed-in browser, Mac app or phone is the key.** Somebody with the person's unlocked phone, or their password,
  reads the reviews. "Sign out other devices" and removing the computer end it.
- **The account server decides who enters.** Whoever controls that Worker, its database or the Cloudflare account can
  open a visit. The daemon's token doesn't help them, and neither does the database alone.
- **The Worker's Cloudflare token can change the domain's DNS.** It is limited to that domain and to tunnels.
- **The list of owners holds emails, and nobody proves that an email is theirs**, because this server sends none. Someone
  who registers an owner's email first could link their own computer, never open the owner's. So the owner signs up
  before the email goes on the list. Require a confirmed email before anyone else gets an account.
- **Another site under the same domain could replace the sign-in cookie**, because the shared sign-in uses `__Secure-`,
  not `__Host-`. The person would then be in somebody else's account, with none of their own computers. The approval page
  and the command line both name the account. The cookie that opens a computer is `__Host-` and can't be replaced.
- **Approving a stranger's link gives that stranger a name on the owner's domain** and the owner's email, but no way into
  the owner's computers. The approval page says to continue only after running the command.
- **A video leaves the computer.** Cloudflare's terms keep video off a tunnel, so the door never passes one. It sends the
  video to the account server's storage, once, and points the player there. The storage locks it with a key made on the
  computer, which Cloudflare uses and doesn't keep. It plays only while the visit is open, stops after a day, and the
  bucket's own rule then deletes it. The door sends it again when somebody opens it later.

## Seeing it work

`pnpm --filter @porcelain/server dev` serves the account pages with a local database. A linked computer also needs a
Cloudflare token in `TUNNEL_API_TOKEN`, `COMPUTER_OWNERS=everyone`, and an HTTPS address for the server when the browser
is on another device. `PORCELAIN_ACCOUNT_URL` sends a second daemon, with its own `PORCELAIN_DATA_DIR`, to that server.

## When a route is added to the daemon

`door.spec.ts` fails until the route is on one of the lists. Add it to `reachable` in the door only when the web app
needs it from away. A route that writes files, runs commands or changes the account stays on the computer.
