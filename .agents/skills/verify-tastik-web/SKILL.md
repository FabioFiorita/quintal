---
name: verify-tastik-web
description: Verify the Tastik web app on a disposable local Vite server with agent-browser, in both languages, light and dark, at desktop and phone widths, with the local analytics and error reporting.
---

# Verify Tastik web

Run from the repository root after `pnpm install --frozen-lockfile`. If no Chromium
binary is available, run `pnpm --filter @quintal/tooling exec agent-browser install`.

```sh
cli=.agents/skills/verify-tastik-web/cli.ts
run=web-review
e=".verify/evidence/$run"
v() { node "$cli" "$@" --run "$run"; }
v doctor
v features
v start
v open /app/
v viewport 1280 900
v inspect
v screenshot "$e/lists-en-1280.png"
v click button 'Your account: you@example.com'
v click menuitem 'Sign out'
v click link 'New to Tastik? Create an account'
v fill textbox Email ana@example.com
v fill-label Password 'correct horse battery'
v click button 'Create account'
v email-link ana@example.com verify_email
v click button 'Your account: ana@example.com'
v click menuitem 'Sign out'
v fill textbox Email you@example.com
v fill-label Password a-local-password
v click button 'Sign in'
v click button 'New list'
v fill textbox 'List name' Kitchen
v choose Kanban
v click button 'Create list'
v fill textbox 'New item' 'Order the sink'
v press Enter
v fill textbox 'New item' 'Pick the tiles'
v press Enter
v drag 'Order the sink' doing
v card 'Pick the tiles'
v press Space
v press ArrowRight
v press ArrowRight
v press Space
v board
v click button 'Edit Pick the tiles'
v screenshot "$e/inspector-en-1280.png"
v press Escape
v open /app/nowhere
v inspect
v click link 'Back to your lists'
v integrations
v throw probe
v integrations
v open '/app/?verify-locale=pt-BR'
v viewport 390 900
v inspect
v scheme dark
v screenshot "$e/lists-pt-br-390-dark.png"
v console
v errors
v stop
```

The app lives under `/app/`, as it does on tastik.fabiofiorita.com. It picks its
language from the browser; add `?verify-locale=pt-BR` (or `en`) to an address to
choose one. The run uses the local analytics and error reporting: `integrations`
prints what they recorded, and `throw` raises an uncaught error on the page.
`scheme` switches between light and dark, `offline on` / `offline off` cuts and restores the page's connection, and `record <path>` / `record stop`
captures a video of a flow. `drag` moves a kanban card into a column (`todo`,
`doing` or `done`) the way a mouse does, `card` focuses one for the keyboard
path, and `board` prints each column's cards. `drag-row <item> <onto>` drags a row by its
handle onto another row when the list is in My order.

Smart Add and Describe a list ask the local client's model, which has no answer
until the run queues one, so Smart Add keeps the note as one item and Describe a
list says it couldn't make the list. `ai-answer <json>` queues the model's next
answer: `{"items":[{"name":"Milk","kind":null,"count":null,"amount":null,"stage":null}]}`
for Smart Add, or `{"name":"Beach weekend","kind":"simple","icon":"luggage","items":[…]}`
with 4 to 12 items for Describe a list. The mic in quick add uses the local speech
adapter, which listens until you press Stop dictating; `speech <transcript>` makes
the next dictation hear that text, and `speech-error <permission_denied|no_speech|failed>`
makes it fail. The desktop app has no mic button.

Attachments: `upload <label> <path>` picks a file through the file input with that
`aria-label` (`'Add files'`), at any size. `paste-file <path> <type>` pastes a file into
the focused field, and `drop-file <path> <type>` drops one onto the middle of the
open dialog; both take files up to 48 KiB. `download <label> <path>` clicks the
control with that `aria-label` (`'Download notes.txt'`) and saves what it downloads,
so `sha256sum` can compare it with the original.

The run starts signed in as you@example.com, password `a-local-password`, with
no lists: the app uses the client's local adapter, which keeps accounts and
lists in memory until the page reloads. `fill-label <label> <value>` fills a
password field, which has no textbox role. `email-link <email> <verify_email|reset_password>`
prints the link the adapter "emailed"; with `--server` it is a real link to
`open`, which confirms the address or leads to the reset page. Real email
through Resend runs only on dev.tastik.fabiofiorita.com. agent-browser refuses to click
the controls whose touch area is widened with `::after` (radios, checkboxes, the
stepper's − and +, a kanban item's stage pill): `choose <label>` picks a radio by
clicking its label, and the others are pressed through the browser tests, or
focused and pressed with Enter or Space.

## With main's server and the Test Store

`start --server` serves the app with the server's test app (`@tastik/server/testing`)
behind `/api` on the same origin: real sign-in, lists in a local D1, and a
subscription the run switches instead of RevenueCat's answer. Purchases go
through the RevenueCat Test Store with its public key, so the paywall shows the
real offering and the Test Store's dialog.

```sh
v start --server
v open /app/
v click link 'New to Tastik? Create an account'
v fill textbox Email ana@tastik.test
v fill-label Password 'correct horse battery'
v click button 'Create account'   # no subscription, no lists and a new browser, so onboarding opens
v open /app/subscribe             # or walk onboarding with Continue and choose; its last step opens the paywall
v click button 'Subscribe'        # the yearly plan's button comes first
v click button 'Test valid purchase'
v subscription on                 # what RevenueCat would now tell the server
v click button 'Already subscribed? Check again'
```

`subscription <on|off|unreachable>` sets what the server hears about every
account; `unreachable` makes it answer `503 subscription_check_failed`. These
give access without a store purchase, so Account has nothing to manage.

Live updates (SHR-13) can't be checked here: the server runs in Node behind Vite,
which doesn't open the list's WebSocket, so an open list never hears another
person's change and only refreshes on focus. Check live updates with two browsers
on the development deployment.

`subscription <app-store|web> <email>` gives one account a renewing store
subscription in the server's local RevenueCat. Create the account or sign in to
it on this run's server first. Account then shows Manage subscription: the
App Store's subscriptions page for `app-store`, RevenueCat's portal for `web`.
Delete account warns that the subscription keeps renewing. `off` removes these
subscriptions too.

```sh
v subscription app-store ana@tastik.test
v open /app/account
```

A phone check reaches the same screens through this server: build the app with
`EXPO_PUBLIC_TASTIK_SERVER` set to the run's address, and switch the
subscription with this command.

The server remembers an active answer, so use a new address to see the paywall
again. The step from the server to RevenueCat is checked only on production.

AI assistants (the consent screen at `/app/connect` and Connected assistants in
Account) need a registered assistant, so use `--server`. Register one with
`curl -X POST <run url>/api/oauth/register -H 'content-type: application/json' -d
'{"redirect_uris":["http://127.0.0.1:<port>/callback"],"client_name":"Claude"}'`,
then open `/app/connect?response_type=code&client_id=<id>&redirect_uri=<encoded
callback>&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256&state=<any>&resource=http%3A%2F%2Ftastik.test%2Fapi%2Fmcp`.
The test app answers as `http://tastik.test`, so `resource` names that origin.
Allow sends the browser to the callback, so listen on that port with a small HTTP
server to read the `code`. Account lists the assistant only after the code is
exchanged at `<run url>/api/oauth/token` (`grant_type=authorization_code`,
`code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`, the same
`redirect_uri`, `client_id` and `resource`). Its access token then answers on
`/api/mcp` until Disconnect, after which it gets `401`.

Two-step sign-in asks for a code from an authenticator app. With the local
client the code is `123456` and the backup codes are `local-backup-1` to
`local-backup-10`. With `--server`, `authenticator-code` prints the current code
for the key the server last handed out, and `backup-code` prints the first of
its backup codes, which works once.

`features` prints what the app's code defines: each screen with its address and
heading in each language, the analytics events and the error report fields.
Open each screen at 1280 px and at 390 or 320 px, in light and dark, and check
that `inspect` shows the page width equal to the viewport width. Check
`v console` and `v errors` before stopping the run.

The browser here is Chromium. The app's browser tests (`pnpm --filter
@tastik/web test`) also run in WebKit, Safari's engine.

Use a distinct run ID for concurrent reviews; `stop` removes the run's state.
Use `status` and `logs` to diagnose startup failures.

## Before the pull request

Run the [ui-review skill](../ui-review/SKILL.md) on every screen the change touches, as
the final pass: it renders each one with the commands above, across its states, and
cuts what people do not need.
