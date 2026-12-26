# Verify Tastik web

Use `--app tastik` with the [verify-web skill](SKILL.md). The app lives under `/app/`. The run starts signed in as
`you@example.com` (password `a-local-password`) with no lists, kept in memory until the page reloads.

The starting points are in `apps/tastik/client/src/starting-points.ts`, shared with the phone. A change that
adds a flow adds its own there. On the web, New list, Search, an item and sharing have no address, so those
points open the page that leads to them.

## First run and sign-in

```sh
v start
v open /app/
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
v click button 'Create account'     # Check your email, until the address is confirmed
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
```

`email-link <email> <verify_email|reset_password>` prints the link the adapter "emailed". Real email runs only on
dev.tastik.fabiofiorita.com. Without a RevenueCat key the paywall is a stand-in with a Subscribe button per plan.

## Lists and boards

```sh
v click button 'New list'
v click button 'Name it'
v fill textbox 'Name' Kitchen
v choose Kanban
v click button 'Create'
v fill textbox 'New item' 'Order the sink'
v press Enter
v fill textbox 'New item' 'Pick the tiles'
v press Enter
v drag 'Order the sink' doing       # todo, doing or done, the way a mouse does
v card 'Pick the tiles'             # focuses the card for the keyboard path
v press Space
v press ArrowRight
v press ArrowRight
v press Space
v board                             # each column's cards
v click button 'Edit Pick the tiles'
v press Escape
v open /app/nowhere
v click link 'Back to your lists'
v integrations
```

- `drag-row <item> <onto>` drags a row by its handle when the list is in My order.
- The stepper's − and + and a kanban item's stage circle widen their touch area, so focus them and press Enter or
  Space.
- In a Multi list a kanban item has a stage circle where a tick box would be, named Move to Doing, then Move to
  Done. On Done it isn't a button, and the item editor's Stage moves it back.
- Attachments: `upload 'Add files' <path>` and `download 'Download notes.txt' <path>`.

## AI and dictation

The local model has no answer until the run queues one: Smart Add (the sparkles toggle in quick add) then keeps the
note as one item, and Describe a list says AI features aren't available. `ai-answer <json>` queues the next answer:

- Smart Add: `{"items":[{"name":"Milk","kind":null,"count":null,"amount":null,"stage":null,"notes":null,"url":null,"tag":null}]}`
- Describe a list, one answer per message: `{"list":{"name":"Beach weekend","kind":"simple","icon":"luggage","items":[…]},"reply":"How many days?","suggestions":["Two days"]}`,
  with `"list":null` for a message that holds no list

The mic listens until you press Stop dictating. `speech <transcript>` sets what the next dictation hears, and
`speech-error <permission_denied|no_speech|failed>` makes it fail.

## Account

The Security tab changes the password and lists the devices: this browser and, with the local client, an iPhone 16.
Sign out on the iPhone asks first; Sign out of other devices keeps this browser signed in. The two-step code is
`123456`, and the backup codes are `local-backup-1` to `local-backup-10`. With `--server`, use
`authenticator-code` and `backup-code`, which prints the first backup code and works once.

## With main's server and the Test Store

`start --server` puts the server's test app (`@tastik/server/testing`) behind `/api` on the same origin: real
sign-in, lists in a local D1, and a subscription the run switches. The paywall is RevenueCat's own, from the Test
Store's current offering. Set `VITE_REVENUECAT_PREVIEW_OFFERING` before `start` to show another, such as
`paywall_a_preview`. `start` refuses any key but a Test Store (`test_`) or Web Billing sandbox (`rcb_sb_`) one.

Walk the first run above from `v open /app/welcome` with `ana@tastik.test`, up to Create account, then:

```sh
v email-link ana@tastik.test verify_email
v open '/api/auth/verify-email?…'     # the printed link's path; the first run goes on to the paywall
v click button 'Subscribe'            # yearly comes selected; a paywall with steps shows Continue first
v click button 'Test valid purchase'
v subscription on                     # what RevenueCat would now tell the server
v click button 'I already subscribed' # the saved first list opens
```

- `subscription <on|off|unreachable>` sets what the server hears about every account; `unreachable` answers
  `503 subscription_check_failed`. This isn't a store purchase, so Account has nothing to manage.
- `subscription <app-store|web> <email> [yearly|monthly|free-week]` gives an account that exists on this server a
  renewing one. `/app/account` then shows the plan, its date and Manage, and Delete account warns that it keeps
  renewing. `off` removes it.
- The server remembers an active answer, so use a new address to see the paywall again.
- A phone build with `EXPO_PUBLIC_TASTIK_SERVER` set to the run's address uses this server too.

Not covered here: the free-week paywall, since the Test Store has no trials; the step from the server to
RevenueCat, checked only in production; and live updates (SHR-13), since Vite doesn't open the list's WebSocket.
Check those with two browsers on the development deployment.

### AI assistants

The consent screen at `/app/connect` and Account's Assistants tab need a registered assistant:

```sh
curl -X POST <run url>/api/oauth/register -H 'content-type: application/json' \
  -d '{"redirect_uris":["http://127.0.0.1:<port>/callback"],"client_name":"Claude"}'
v open '/app/connect?response_type=code&client_id=<id>&redirect_uri=<encoded callback>&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256&state=<any>&resource=http%3A%2F%2Ftastik.test%2Fapi%2Fmcp'
```

The test app answers as `http://tastik.test`, so `resource` names that origin. Allow sends the browser to the
callback; listen on that port for the `code` and exchange it at `<run url>/api/oauth/token`
(`grant_type=authorization_code`, `code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`, and the same
`redirect_uri`, `client_id` and `resource`). The assistant is listed only after that, and its token answers on
`/api/mcp` until Disconnect, then gets `401`.
