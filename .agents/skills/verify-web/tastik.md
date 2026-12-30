# Verify Tastik web

Use `--app tastik` with the [verify-web skill](SKILL.md). The app lives under `/app/`. The run starts signed in as
`you@example.com` (password `a-local-password`) with a list of each kind.

Tastik has no pretend version of its own server. The run has the real one, with a database in memory, so what the
page shows is what the server answers, and it stays when the page reloads. `v open '/app/?start=<name>'` starts
over with new data. Only what the server calls outside is pretend: Apple's and Google's pages, the store, the model
and email. `ask` tells it something while the page is open, and a wrong name lists every command:

```sh
v ask answerAfter 4000                       # each answer takes 4 seconds; 0 ends it
v ask breakDown true                         # each answer fails; false ends it
v ask authenticatorCode                      # the two-step code
v ask lastEmail you@example.com reset_password   # the link in the last one
v ask openLink <link>                        # what opening an email's link does
v ask lapse                                  # or subscribe '{"plan":"yearly"}', for every account
v ask limitAiTo 0                            # the AI requests are used up
```

After editing server code, `v stop` and `v start` again.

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
v ask openLink "$(v ask lastEmail ana@example.com verify_email | jq -r .link)"
v click button "I've confirmed"
v wait Habits                       # the saved first list opens
v click button 'Your account: ana@example.com'
v click menuitem 'Sign out'
v click button 'I already have an account'
v fill textbox Email you@example.com
v fill-label Password a-local-password
v click button 'Sign in'
```

Continue with Apple and Google open a stand-in page that asks for the email to sign in with. Without a RevenueCat key the paywall is a stand-in with a Subscribe button per plan.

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

The model has no answer until the run queues one: Smart Add (the sparkles toggle in quick add) then keeps the
note as one item, and Describe a list says AI features aren't available. `ask aiAnswer <json>` queues the next answer,
and `ask aiBreakDown true` makes the model unreachable:

- Smart Add: `{"items":[{"name":"Milk","kind":null,"count":null,"amount":null,"stage":null,"notes":null,"url":null,"tag":null}]}`
- Describe a list, one answer per message: `{"list":{"name":"Beach weekend","kind":"simple","icon":"luggage","items":[…]},"reply":"How many days?","suggestions":["Two days"]}`,
  with `"list":null` for a message that holds no list

The mic listens until you press Stop dictating. `speech <transcript>` sets what the next dictation hears, and
`speech-error <permission_denied|no_speech|failed>` makes it fail.

## Account

The Security tab changes the password and lists the devices: this browser and two phones. Sign out on a phone asks
first; Sign out of other devices keeps this browser signed in. Turning on two-step sign-in shows the backup codes,
each of which works once, and `ask authenticatorCode` prints the code an authenticator app would show.

## Another person

Changes to a shared list reach the other people's open pages. Open `/app/?start=shared-list`, then sign in as
`bia@example.com` (password `a-local-password`) at the run's address from a second `agent-browser --session`.

## RevenueCat's Test Store

`VITE_REVENUECAT_KEY=<test key> v start` shows RevenueCat's own paywall, from the Test Store's current offering. Add
`VITE_REVENUECAT_PREVIEW_OFFERING` to show another, such as `paywall_a_preview`. `start` refuses any key but a Test
Store (`test_`) or Web Billing sandbox (`rcb_sb_`) one.

```sh
v open '/app/?start=paywall'
v click button 'Subscribe'            # yearly comes selected; a paywall with steps shows Continue first
v click button 'Test valid purchase'
v ask subscribe                       # what RevenueCat would now tell the server
v click button 'I already subscribed'
```

`ask subscribe '{"account":"you@example.com","store":"app_store","plan":"monthly","trial":true,"until":"2027-01-06T12:00:00.000Z"}'`
gives one account a renewing plan. Account then shows the plan, its date and Manage, and Delete account warns that
it keeps renewing.

Not covered here: the free-week paywall, since the Test Store has no trials, and the step from the server to
RevenueCat, checked only in production.

## AI assistants

The consent screen at `/app/connect` and Account's Assistants tab need a registered assistant:

```sh
curl -X POST <run url>/api/oauth/register -H 'content-type: application/json' \
  -d '{"redirect_uris":["http://127.0.0.1:<port>/callback"],"client_name":"Claude"}'
v open '/app/connect?response_type=code&client_id=<id>&redirect_uri=<encoded callback>&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256&state=<any>&resource=<encoded run url>%2Fapi%2Fmcp'
```

`v status` prints the run's URL. Allow sends the browser to the
callback; listen on that port for the `code` and exchange it at `<run url>/api/oauth/token`
(`grant_type=authorization_code`, `code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`, and the same
`redirect_uri`, `client_id` and `resource`). The assistant is listed only after that, and its token answers on
`/api/mcp` until Disconnect, then gets `401`.
