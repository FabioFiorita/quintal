# Verify Tastik web

Use `--app tastik` with the [verify-web skill](SKILL.md). This walk creates an account
through the first run, signs in, builds a kanban list and checks the not-found page:

```sh
cli=.agents/skills/verify-web/cli.ts
run=web-review
e=".verify/evidence/$run"
v() { node "$cli" --app tastik "$@" --run "$run"; }
v doctor
v features
v start
v open /app/
v viewport 1280 900
v inspect
v screenshot "$e/lists-en-1280.png"
v click button 'Your account: you@example.com'
v click menuitem 'Sign out'         # signing out opens the welcome
v click button 'Get started'        # new accounts start in the first run
v choose 'Counts and habits'
v click button Continue
v choose 'Glasses of water'         # the try step asks for one change
v click button Continue
v choose 'Just me'
v click button Continue
v click button Continue             # what gets in the way may stay empty
v choose Instagram
v click button Continue
v wait Continue                     # setting up shows the list's items one at a time
v click button Continue
v click button 'Save my list'
v fill textbox Email ana@example.com
v fill-label Password 'correct horse battery'
v click button 'Create account'
v screenshot "$e/verify-email-en-1280.png"
v email-link ana@example.com verify_email
v click button "I've confirmed"
v wait 'Not confirmed yet'
v confirm-email ana@example.com
v click button "I've confirmed"
v wait Habits                       # the saved first list opens
v click button 'Your account: ana@example.com'
v click menuitem 'Sign out'
v click button 'I already have an account'
v fill textbox Email you@example.com
v fill-label Password a-local-password
v click button 'Sign in'
v click button 'New list'
v click button 'Name it'
v fill textbox 'Name' Kitchen
v choose Kanban
v click button 'Create'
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

The app lives under `/app/`, as it does on tastik.fabiofiorita.com. The run uses the
local analytics and error reporting: `integrations` prints what they recorded from
`window.__tastik`. `drag` moves a kanban card into a column (`todo`,
`doing` or `done`) the way a mouse does, `card` focuses one for the keyboard
path, and `board` prints each column's cards. `drag-row <item> <onto>` drags a row by its
handle onto another row when the list is in My order.

Smart Add (the sparkles toggle in quick add, which sends the note on Enter or Add
while it is on) and Describe a list ask the local client's model, which has no answer
until the run queues one, so Smart Add keeps the note as one item and Describe a
list says AI features aren't available. `ai-answer <json>` queues the model's next
answer: `{"items":[{"name":"Milk","kind":null,"count":null,"amount":null,"stage":null}]}`
for Smart Add, or `{"name":"Beach weekend","kind":"simple","icon":"luggage","items":[…]}`
with 4 to 12 items for Describe a list. The mic in quick add and in New list's
Describe it field uses the local speech adapter, which listens until you press Stop dictating; `speech <transcript>` makes
the next dictation hear that text, and `speech-error <permission_denied|no_speech|failed>`
makes it fail. The desktop app has no mic button.

Attachments: the file input is `upload 'Add files' <path>`, and a download control is
named like `download 'Download notes.txt' <path>`.

The run starts signed in as you@example.com, password `a-local-password`, with
no lists: the app uses the client's local adapter, which keeps accounts and
lists in memory until the page reloads. `email-link <email> <verify_email|reset_password>`
prints the link the adapter "emailed"; with `--server` it is a real link to
`open`, which confirms the address or leads to the reset page. A new
email-and-password account stops on Check your email, the first run's step
before the paywall, until its address is confirmed: `confirm-email <email>` opens the local adapter's link, and
I've confirmed (or coming back to the tab) moves on. Real email
through Resend runs only on dev.tastik.fabiofiorita.com. The stepper's − and + and a
kanban item's stage circle widen their touch area, so focus them and press Enter or Space.
In a Multi list a kanban item starts with a stage circle where a tick box would be: empty
on To do, half filled on Doing, ticked on Done. Its accessible name says Move to Doing, then
Move to Done; on Done it isn't a button, and the item editor's Stage moves it back.

## With main's server and the Test Store

`start --server` serves the app with the server's test app (`@tastik/server/testing`)
behind `/api` on the same origin: real sign-in, lists in a local D1, and a
subscription the run switches instead of RevenueCat's answer. The paywall is
RevenueCat's own, drawn in the page from the Test Store's current offering, and buying
opens the Test Store's dialog. Set `VITE_REVENUECAT_PREVIEW_OFFERING` to an offering's
identifier before `start` to show one that isn't current yet, such as
`paywall_a_preview`; production builds refuse it.

```sh
v start --server
v open /app/welcome
v click button 'Get started'        # new accounts start in the first run
v choose 'Counts and habits'
v click button Continue
v choose 'Glasses of water'         # the try step asks for one change
v click button Continue
v choose 'Just me'
v click button Continue
v click button Continue             # what gets in the way may stay empty
v choose Instagram
v click button Continue
v wait Continue                     # setting up shows the list's items one at a time
v click button Continue
v click button 'Save my list'
v fill textbox Email ana@tastik.test
v fill-label Password 'correct horse battery'
v click button 'Create account'   # Check your email, a step of the first run, until the address is confirmed
v email-link ana@tastik.test verify_email
v open '/api/auth/verify-email?…' # the printed link's path, without http://tastik.test; the server
                                  # confirms the address and sends the browser to /app/
                                  # with no subscription, the first run goes on to its last step, the paywall
v click button 'Subscribe'        # yearly comes selected; a paywall with steps shows Continue first
v click button 'Test valid purchase'
v subscription on                 # what RevenueCat would now tell the server
v click button 'I already subscribed'   # the saved first list opens
```

The Test Store has no free trials, so the free-week version of the paywall isn't shown
here. `start` takes only a Test Store (`test_`) or Web Billing sandbox (`rcb_sb_`) key in
`VITE_REVENUECAT_KEY`; `start --server` refuses a production key too and always uses the
Test Store.
Without a key, `start` shows a local stand-in for the paywall with the list name and a
Subscribe button per plan.

`subscription <on|off|unreachable>` sets what the server hears about every
account; `unreachable` makes it answer `503 subscription_check_failed`. These
give access without a store purchase, so Account has nothing to manage.

Live updates (SHR-13) can't be checked here: the server runs in Node behind Vite,
which doesn't open the list's WebSocket, so an open list never hears another
person's change and only refreshes on focus. Check live updates with two browsers
on the development deployment.

`subscription <app-store|web> <email> [yearly|monthly|free-week]` gives one account a
renewing store subscription in the server's local RevenueCat, on the yearly plan unless
you name another; `free-week` is the yearly plan in its free week. Create the account or sign in to
it on this run's server first. Account's Subscription tab then shows the plan, its date and Manage: the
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
server to read the `code`. Account's Assistants tab lists the assistant only after the code is
exchanged at `<run url>/api/oauth/token` (`grant_type=authorization_code`,
`code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`, the same
`redirect_uri`, `client_id` and `resource`). Its access token then answers on
`/api/mcp` until Disconnect, after which it gets `401`.

Account's Security tab changes the password: Change on the Password row asks for the
current password (`a-local-password` with the local client) and a new one.

Account's Security tab lists the signed-in devices: this browser as This device
and, with the local client, an iPhone 16 last active two days ago. Sign out on
the iPhone asks first and removes it; Sign out of other devices keeps this
browser signed in.

Two-step sign-in asks for a code from an authenticator app. With the local
client the code is `123456` and the backup codes are `local-backup-1` to
`local-backup-10`. With `--server`, `authenticator-code` prints the current code
for the key the server last handed out, and `backup-code` prints the first of
its backup codes, which works once.
