# Tastik first-release checklist

This file is temporary. Each entry is one feature of the first release, with the check that proves it. The release is done when every check passes. Then this file is deleted.

## How to read an entry

- **Surfaces** say where the feature ships:
  - **web:** the web app at `/app`.
  - **ios:** the Expo app on iPhone and iPad.
  - **desktop:** the Electron app on macOS.
  - **server:** the API under `/api`.
  - **site:** the marketing site.
- **Checks** are scripted and use the local adapters unless they say otherwise:
  - **server:** a spec against a local Worker.
  - **web:** an agent-browser flow. The same flow runs in the desktop app, which is reached through `--remote-debugging-port` and `agent-browser connect`.
  - **phone:** a screen spec in the browser (`mobile/src/**/*.spec.tsx`), plus a walk on the Android emulator with the verify-mobile skill. Android doesn't ship; the emulator is the everyday check for what the phone app shares across platforms.
  - **iOS simulator:** for what only iOS has: Apple's native sign-in, store purchases, the widget, Siri and the v4 import. These run on one simulator at a time.
  - **Integration:** the same behavior with a real account (Apple, Google, RevenueCat sandbox, Resend). Run it before release. Only the production server sends email; the others keep it for you to read.
- An entry checks every surface it lists. A check line that names one surface applies to that surface; the rest run the same flow.
- "Site promises this" means the live site already sells the feature.

## Accounts and sign-in

### ACC-1 Sign in with Apple

- Does: One tap creates or opens the account. Hide-my-email addresses work. Desktop signs in through the browser.
- Surfaces: web, ios, desktop, server
- Check: server: a stubbed Apple ID token creates a session and `GET /api/auth/get-session` returns the account; a second sign-in returns the same account.
  - phone and web: the Apple button signs in with the local adapter on the phone, and starts Apple's page on the web (`sign-in/screen.spec.tsx` in each app).
  - desktop: the Mac app opens the sign-in in the person's own browser and waits with Cancel; the browser's last page hands back `tastik://sign-in`, and the app trades its one-time code for a session. `packages/auth/src/server/desktop-sign-in.spec.ts`: the round trip with Apple and Google, the browser's own Tastik session and other devices' sessions untouched, a code useless without the app's verifier, used once, dead after a minute. `desktop/testing/sign-in.spec.ts`: a link the app didn't start, a stray state, a replay, a late link, Cancel and trying again. verify-desktop `start --server` walks it with agent-browser as the browser (`verify-desktop/tastik.md`).
  - iOS simulator: the native button signs in with the local adapter.
  - Integration: a real Apple ID on the web, on an iPhone with the Preview build and in the signed Mac app → the paywall or the lists open.

### ACC-2 Sign in with Google

- Does: One tap creates or opens the account with a Google account. Desktop signs in through the browser.
- Surfaces: web, ios, desktop, server
- Check: server: a stubbed Google ID token creates a session, and a second sign-in returns the same account; the iPhone app's own Google client ID is accepted.
  - phone and web: the Google button signs in with the local adapter on the phone, and starts Google's page on the web.
  - desktop: as ACC-1, through the person's own browser.
  - Integration: a real Google account on the web, on an iPhone with the Preview build and in the signed Mac app → the paywall or the lists open.

### ACC-3 Sign up and sign in with email and password

- Does: Create an account with an email and a password at the first run's account step, then sign in with them. Sign in only signs in, and the old `/sign-up` address opens the welcome. A wrong password says so without revealing whether the email exists.
- Surfaces: web, ios, desktop, server
- Check: web and phone: sign up a fresh email → signed in; sign out; the wrong password → the error; the right one → the lists.

### ACC-4 Reset a forgotten password

- Does: "Forgot password?" emails a reset link. The link sets a new password. The email is in the account's language.
- Surfaces: web, ios, desktop, server
- Check: server: request a reset → the local mailer holds one link; the link sets a new password; the new password signs in and the old one fails; a used link fails.
  - web: the same flow through the screens.
  - Integration: the reset email arrives through Resend.

### ACC-13 Verify the email address

- Does: A password account verifies its email through an emailed link. A link from a web sign-up opens the web app, signed in, even in a browser that didn't sign up; one from the phone or the desktop app opens a Tastik page that says the email is confirmed, or that the link expired and to ask the app for a new one, in the account's language. Until then it stops on Check your email, before the paywall and the lists: inside the first run, as the step between the account step and the paywall, when this device reached the account step, else on a page of its own. There it can send the link again or sign out to use a different email (Back, inside the first run); it can't invite people or be invited. Apple and Google addresses count as verified and never see it.
- Surfaces: web, ios, desktop, server
- Check: server: an unverified account inviting someone → `email_not_verified`; after the link → the invite succeeds. `accounts/email-confirmed.spec.ts`: a phone or desktop link → Email confirmed in its language; a web link → `/app/`, with that browser signed in.
  - web: `verify-email/screen.spec.tsx`: an account made at the first run's account step → Check your email as step 10 of 11 of the first run, at `/welcome`; `/welcome`, `/subscribe`, `/verify-email`, `/` and `/account` stay on it; one whose browser never reached the account step → Check your email on its own page with no bar, then the list it asked for; after the link → the app; resend; use a different email.
  - desktop: `window.spec.ts`: a new account stops on Check your email, a step of the first run, in the window.
  - phone: `packages/phone` `entry.spec.ts`: an unconfirmed account opens the first run when this device reached its account step, else `/verify-email`, before anything else; `paywall/entry-gate.spec.tsx` decides without asking for the subscription; `verify-email/screen.spec.tsx`.

### ACC-14 Two-factor sign-in

- Does: A password account can turn on two-factor from Account on the web or Settings → Sign-in and security on the phone, with an authenticator app and backup codes. An account without a password is asked to create one first. Sign-in then asks for a code. It is optional.
- Surfaces: web, ios, desktop, server
- Check: server: turn it on → a password sign-in without a code is refused; a valid code signs in; each backup code works once.
  - web: turn it on with a code generated from the shown secret → sign out → sign in asks for the code.
  - web: with the backup codes on screen, a click outside the Account window → the codes stay. At any other moment the click closes the window.

### ACC-15 Add a way to sign in

- Does: Account → Security on the web, and Settings → Sign-in and security on the phone, list the ways the account signs in (Apple, Google, password) and add a missing one from a signed-in session. The account's email stays the same, even when the added Apple or Google account uses another address. An Apple or Google account that already has its own Tastik account is refused with a sentence that says to keep using the current sign-in method; nothing is merged. "Create a password" sends the reset link (ACC-4) to the account's email; for a Hide My Email account it says the link goes to the address the person uses with Apple. The desktop app shows the ways the account has and offers only a password. An account with a password changes it in Sign-in and security (Account → Security on the web) by typing the current password and a new one; every device stays signed in.
- Surfaces: web, ios, desktop, server
- Check: server: signed-out sign-in keeps matching by email exactly as before, and adding needs a session, refuses an identity another account holds, is rate limited, and revokes an added Apple identity on Delete account (`packages/auth/src/server/sign-in-methods.spec.ts`).
  - phone and web: add Google, the refusal sentence, the password through the reset email, a password for Hide My Email worded around Apple, in both languages (`packages/auth/src/mobile/sign-in-methods.spec.tsx`, `apps/tastik/web/src/features/account/sign-in-methods.spec.tsx`).
  - phone and web: change the password with a wrong current one (refused), a short new one (refused), then the right one; the new password signs in (`packages/auth/src/mobile/settings.spec.tsx`, `apps/tastik/web/src/features/account/sign-in-methods.spec.tsx`).
  - iOS simulator: Connect Apple opens the native sheet and the Apple card turns to Connected.
  - Integration: a real Google account added to an Apple Hide My Email account → both sign in to the same lists.

### ACC-7 Sign out

- Does: Ends this device's session. "Your lists stay in your account."
- Surfaces: web, ios, desktop, server
- Check: web: Sign out → the welcome (`/app/welcome`), with the device's first-run answers forgotten; opening `/app/lists/<id>` → sign-in.

### ACC-8 Devices

- Does: Lists where the account is signed in, with this device marked, and signs out one device or all the others after a confirmation; this device stays signed in.
- Surfaces: web, ios, desktop, server
- Check: sign in on the web and the phone; phone: Settings → name → Devices → Sign out of other devices → the web's next request goes to sign-in and the phone stays signed in.

### ACC-9 Account screen

- Does: On the phone, Settings shows the name and email, Subscription, Assistants, Preferences, Help and Sign out. The name row opens Sign-in and security: Your name, ways to sign in, two-step sign-in, Devices and Delete account. The web's Account shows the email with every action.
- Surfaces: web, ios, desktop
- Check: open Settings on the phone and Account on the web → every action is there.

### ACC-11 Display name

- Does: The name collaborators see on the member list and on items they added. It comes from Apple or Google, or the person types it once; Settings → Sign-in and security → Your name changes it on the phone.
- Surfaces: web, ios, desktop, server
- Check: share a list; the collaborator opens Members → sees the owner's name.

### ACC-12 Delete account (site promises this)

- Does: "Delete your account?" deletes the account and every list it owns, and revokes Sign in with Apple tokens.
  - With an active App Store subscription, the screen first says "Your subscription keeps renewing until you cancel it" and offers Manage subscription. With a renewing web subscription, it recommends cancelling first because automatic cancellation can fail.
  - A web subscription is cancelled, if RevenueCat's API allows it.
  - The customer is deleted from RevenueCat.
- Surfaces: web, ios, desktop, server
- Check: server: an Apple-signed account deletes → `GET /api/auth/get-session` returns no session, its lists are gone, and the stubbed Apple revoke and RevenueCat delete were called.
  - web: an App Store subscriber sees the renewal warning and Manage subscription before Delete; a web subscriber sees the risk of another charge and can cancel the deletion.

## Subscriptions and paywall

### PAY-1 One subscription unlocks everything (site promises this)

- Does: Without the `tastik_pro` entitlement the apps show the paywall. A lapsed subscriber keeps reading their lists and can copy them as Markdown, but can't change them. Lists shared with someone stay free for them to edit (SHR-14). Apple's billing grace period still counts as subscribed.
- Surfaces: web, ios, desktop, server
- Check: server: no entitlement → reads succeed and changes to the account's own lists answer 402 `subscription_required`. A plan RevenueCat still lists after its end date (Apple's billing grace period) keeps access, and the server asks RevenueCat again within the hour (`packages/subscriptions/src/server/domain.spec.ts`).
  - web and phone: `subscribed: false` with lists → the lists read, editing offers the paywall; `subscribe()` → editing works.

### PAY-2 Yearly plan with the first week free (site promises this)

- Does: $14.99 a year (R$59.90) with a 7-day free trial.
- Surfaces: web, ios, desktop
- Check: the local purchases adapter offers the yearly plan with a trial → the paywall reads "…a year, first week free"; buy → the lists open.
  - Integration: the RevenueCat sandbox offering shows the trial.

### PAY-3 Monthly plan (site promises this)

- Does: $2.99 a month (R$14.90), with no trial.
- Surfaces: web, ios, desktop
- Check: local adapter → buy monthly → the lists open.
  - Integration: a sandbox purchase → the server reports active, ending one period out.

### PAY-4 RevenueCat paywall on the phone

- Does: The phone app shows RevenueCat's own paywall.
- Surfaces: ios
- Check: phone: an unsubscribed account → the RevenueCat paywall shows both plans; a Test Store purchase → the lists open.
  - iOS simulator: the same with a StoreKit sandbox purchase.

### PAY-5 RevenueCat Web Billing on the web

- Does: The web buys through RevenueCat Web Billing (Stripe). The desktop app opens the web checkout in the browser; back in the app, "I already subscribed" opens the lists.
- Surfaces: web, desktop
- Check: web: a sandbox purchase → back in the app → the lists open with no reload loop.
  - desktop: Subscribe opens the browser; "I already subscribed" after a purchase → the lists open.

### PAY-6 Restore purchases

- Does: Re-reads store purchases, then asks the server again. When the store holds no subscription or the restore fails, the server is still asked before anything is said, so a subscription bought on the web opens the lists (PAY-7). If the server sees none either, the paywall says "Tastik doesn't see a subscription on this account yet." or that the restore failed, with Try again, and nothing counts as restored. Someone with the old free lists also has Restore purchases on Lists and on each read-only list, next to "Bought Pro before? It still counts.", and Welcome back says Pro can be restored after signing in. The first time someone without a plan leaves the import offer, imported or not, one screen asks "Did you already have Pro?", with Restore purchases and "I didn't have Pro".
- Surfaces: ios
- Check: phone: local adapter with a stored purchase → Restore → the lists open; with none → the message, and no `purchases_restored`; a restore the store fails while the server sees no subscription → "Tastik couldn't restore your purchases. Try again." with Try again under it. `packages/subscriptions` `revenuecat.spec.ts`: RevenueCat's restore with no active entitlement reaches the paywall as nothing restored.
  - Integration: a sandbox Apple ID on a fresh install → Restore → the lists open.

### PAY-7 Check the subscription again

- Does: Asks the server for the subscription again. The web and desktop have "I already subscribed", because RevenueCat has no Restore there. On the phone, Restore purchases does it when the store holds nothing or fails, and the paywall has no button of its own until something goes wrong: then a message and a compact Try again show under it. While the server is asked, a loading state covers the phone's plans.
- Surfaces: web, ios, desktop
- Check: web and desktop: subscribe on the phone, open the web paywall, "I already subscribed" → the lists open.
  - phone: subscribe on the web, open the phone's paywall, Restore purchases → the lists open, with no `purchases_restored`. A purchase the server can't see yet, or can't check → the message and Try again → the lists open once it can. The normal paywall shows no message and no Try again.

### PAY-8 The server owns "subscribed"

- Does: The server asks RevenueCat with the account ID. It remembers an active answer until the period ends and an inactive one for a minute. When RevenueCat is down it answers `503 subscription_check_failed`, never the paywall.
- Surfaces: web, ios, desktop, server
- Check: server: a RevenueCat stub returning 500 → 503 with the check-failed code.
  - web and phone: a failed subscription check → the lists open, never the paywall.

### PAY-9 Earlier Tastik Pro buyers get the subscription free (site promises this)

- Does: An Apple ID that bought the v4 one-time Pro (`com.fabiofiorita.tastik.tastik_499_pro`) gets `tastik_pro` for good on every surface, once it restores in the iOS app. Buyers without an iPhone go through support.
- Surfaces: ios, server
- Check: server: a RevenueCat stub with a lifetime `tastik_pro` → the subscription is active with no end.
  - Integration: an iOS sandbox Apple ID owning `tastik_499_pro` → Restore → the same account on the web opens the lists.

### PAY-10 Manage or cancel the subscription

- Does: Account on the web, and Settings on the phone, link to the App Store or the Stripe portal, wherever the person subscribed.
- Surfaces: web, ios, desktop
- Check: local adapter subscribed on the web → Account → Manage subscription points to the Stripe portal.
  - Integration: a sandbox account opens the right store page.

### PAY-11 Purchases follow the account

- Does: The RevenueCat app user ID is the account ID, so a purchase on any surface unlocks all of them.
- Surfaces: web, ios, desktop, server
- Check: buy on the phone → sign in on the web → the lists open without the paywall.

### PAY-14 Fair-use limits (site promises this)

- Does: 1,000 lists per account, 5,000 items per list, 100 tags per list and about 60 changes a minute. Past that: "Delete one to make another" or "Wait a minute".
- Surfaces: web, ios, desktop, server
- Check: server: the 1,001st list → `list_limit_reached`; the 101st tag → `tag_limit_reached`; the 61st change in a minute → 429 `too_many_changes`.

### PAY-15 A reminder before the free week ends

- Does: Two days before the free week ends, one email in the account's language says the day it ends and that the plan starts then (the account's local date, no clock time), and where the subscription is managed: in Settings on the iPhone or iPad, or from Account for a web subscription. It never asks anyone to cancel. A cancelled, converted or ended trial gets nothing, and nobody gets it twice.
- Surfaces: server
- Check: server: the shared trial-reminder suite against local D1 with the hourly schedule → one email in English or Portuguese for a renewing trial ending within two days, none for cancelled, converted, ended or trial-less subscriptions, none twice across repeated or overlapping runs, and a failed send or RevenueCat outage retried on the next run.
  - Integration: a sandbox trial on the iPhone and a Web Billing sandbox trial → each email arrives two days before the trial ends, including at a Hide My Email address.

## Lists

### LST-1 Your lists

- Does: Shows owned and shared lists, each with its name across the row (two lines at most on the phone) and one quieter line below: its kind, "Shared" with a people icon for a shared list, and "{done} of {total} done" at the end. Has empty, loading and retry states.
- Surfaces: web, ios, desktop, server
- Check: seed 3 lists → 3 rows with the right progress. iOS simulator: with more lists than fit, scroll → the large title folds into the bar instead of staying over the cards.

### LST-2 Sort the lists

- Does: By date created, date updated or name, either direction, remembered per account.
- Surfaces: web, ios, desktop, server
- Check: web: choose Name ascending → the rows reorder; phone, same account → the same order.

### LST-3 Create a list with a name and a kind (site promises this)

- Does: A name of 1–120 characters, one of five kinds, and an icon and colour. Opens the new list.
- Surfaces: web, ios, desktop, server
- Check: create "Groceries" as Stepper → the list opens empty with the Stepper controls.

### LST-4 Rename a list

- Does: Edit the name in Edit list, the same form New list uses for the name, kind, icon and colour.
- Surfaces: web, ios, desktop, server
- Check: rename → the new name shows on the list and in Your lists.

### LST-5 Change a list's kind later

- Does: Converts every item. Kanban Done becomes ticked and back, the stage survives a round trip, and Multi keeps each item's old kind.
- Surfaces: web, ios, desktop, server
- Check: a Kanban list with 1 Done and 1 To do → change to Simple → 1 ticked and 1 not; change back → the original stages.

### LST-6 List icon

- Does: Pick an icon per list from a small Lucide set. v4 SF Symbols map to it on import.
- Surfaces: web, ios, desktop, server
- Check: pick an icon → it shows on the row on the web and the phone.

### LST-7 List colour

- Does: Pick one of about 10 colours that fit the calm look.
- Surfaces: web, ios, desktop, server
- Check: pick a colour → it shows on the row on the web and the phone.

### LST-9 Delete a list

- Does: "Delete {name}?" removes the list and its items.
- Surfaces: web, ios, desktop, server
- Check: delete → confirm → gone, and `GET` the list returns 404.

### LST-10 Duplicate a list

- Does: Makes "{name} Copy" with its settings, tags, items and attachments, keeping their state. Any member can copy a shared list into their own account. Copied files count against the storage of whoever made the copy. A list with files asks first and says so; one without files is copied straight away.
- Surfaces: web, ios, desktop, server
- Check: duplicate a list with 3 items, 1 tag and 1 attachment → it asks first, Cancel makes no copy, and after confirming the copy has all of them with the same ticks; the copier's storage use grows by the file's size.

### LST-11 Show or hide completed items

- Does: A per-list switch, saved per person.
- Surfaces: web, ios, desktop, server
- Check: tick 1 of 3, hide completed → 2 rows; reload → still 2.

### LST-12 Hide checkboxes

- Does: A per-list switch that removes the tick circle (not for Kanban).
- Surfaces: web, ios, desktop, server
- Check: turn it on → the rows have no checkbox.

### LST-13 Show the total

- Does: A per-list switch, on by default for Calculator. The total adds the amounts of unticked rows ("what's left"), each times its count. Once an amount is ticked, it shows two: Ticked and Left. Stepper counts never add into either. A list where no item has an amount shows no total.
- Surfaces: web, ios, desktop, server
- Check: 420, 35 and −12 → Total 443; tick 35 → Ticked 35 and Left 408; set the count of 420 to 2 → Left 828; a Multi list with a stepper row at 6 and an amount of 10 → Total 10.

### LST-14 Sort items in a list

- Does: By date created, date updated, name or Manual (ITM-14), either direction, saved per person. Choosing My order starts from the top; the web can then turn it over with Bottom first.
- Surfaces: web, ios, desktop, server
- Check: sort by Name descending → the order flips; another member's order is unchanged.

### LST-15 Reopen the last list on launch

- Does: The apps open the list you had open last.
- Surfaces: web, ios, desktop, server
- Check: open a list, relaunch → that list opens.

### LST-16 Missing list

- Does: A deleted list, or one you were removed from, shows "You don't have this list anymore." with "Back to your lists". The server answers both the same way, so it never says whether a list exists.
- Surfaces: web, ios, desktop
- Check: open `/app/lists/<deleted id>` → the message and the back link.

## Items

### ITM-1 Quick add

- Does: Type and press Add or Return. The field stays ready for the next item. Kanban items start in To do; on the web, a Multi list asks for the kind. The phone reads several items, counts and amounts as they're typed, shows them above the text, and adds them together with one Undo. "As one item" keeps the text whole. In a Multi list, a count or an amount gives the item its kind.
- Surfaces: web, ios, desktop, server
- Check: add 3 items in a row without leaving the field → 3 rows in order.
  - phone: "milk, 6 eggs" in a Stepper list → two rows above the text, then 2 items added with counts 1 and 6; Undo → both go and the text is back.
  - phone: the arrow at the left of the field hides the keyboard and keeps the text.
  - phone: add one item → the note offers Details beside Undo, and Details opens the item's page; add two together → only Undo. The note goes away after 10 seconds.
  - phone: hold the send button with one item typed and let go → it's added and its page opens; with several, or offline → only added.

### ITM-2 Tick and untick

- Does: A checkbox per row, struck through at once.
- Surfaces: web, ios, desktop, server
- Check: tick → struck through; reload → still ticked.

### ITM-3 Item notes

- Does: Multi-line notes on any item. The first line shows under the name.
- Surfaces: web, ios, desktop, server
- Check: add a 2-line note → the row shows line 1 and the editor shows both.

### ITM-4 Item link

- Does: An http(s) link per item. The row shows the host, and tapping opens it. Anything else: "Start the link with https:// or http://.".
- Surfaces: web, ios, desktop, server
- Check: set `https://example.com/x` → the row shows example.com and opens it; `ftp://x` → the error.

### ITM-5 Edit an item

- Does: The editor has name, notes, link, tag, attachments and the kind's fields (count and step, amount and count, stage), plus Delete. Saving sends only what changed, so a new count or stage is kept without a connection, and after someone else edited the item. An empty number is refused with "Enter a number.".
- Surfaces: web, ios, desktop, server
- Check: open an item → rename it and change the step → both are saved after a reload.
  - web, narrower than 1024 pixels: type a note and click outside the window → Discard changes?; with nothing changed, the window closes.
  - phone: type a note, then swipe down, press Close or go back → Discard changes?; Save, Delete and an untouched item don't ask. Edit list and New list do the same: `mobile/src/features/edit-item/leaving.spec.tsx`.
  - web: type a note, then close, pick another item beside the list, open another list or go back → Discard changes?; Keep editing keeps the note, Discard goes on. With nothing changed, or after Save, nothing is asked. An item picked in the search takes the place of the one open. New list and Edit list ask on closing too: `web/src/features/list/item-panel.spec.tsx`, `lists/list-dialog.spec.tsx` and `lists/list-chat.spec.tsx`.

### ITM-6 Delete an item

- Does: On the phone, a swipe, the long-press menu or the editor deletes it. On the web and the computer, the row's menu, a right-click or the editor does. Nothing is asked. For a few seconds the list offers Undo, which puts the item back in its place with its fields and files. Deleting from the editor opens the item's list.
- Surfaces: web, ios, desktop, server
- Check: delete → the row is gone after a reload; delete, then Undo → the row is back in the same place, also after a reload (`list/screen.spec.tsx` on the web and on the phone).
  - client: an item added back with its id has its files again, and one added in front of another keeps that place: `client/src/features/lists/adapters/http-attachments.spec.ts` and `http-items.spec.ts`.

### ITM-7 Duplicate an item

- Does: Copies every field except attachments, which stay with the original. An item with files says so and asks first, also when several selected items are duplicated. A ticked item's copy starts unticked; Done cards stay Done.
- Surfaces: web, ios, desktop, server
- Check: duplicate a ticked item → a new unticked row with the same fields; duplicate an item with a file → it asks first, Cancel makes no copy, and the copy has no files.

### ITM-8 Copy a field

- Does: Copy title, Copy notes, Copy link or Copy value from the item's menu.
- Surfaces: web, ios, desktop
- Check: Copy title → the clipboard holds the name.

### ITM-9 Select several items

- Does: Select mode with a count. Duplicate, Tag or Clear tag, Complete, Reopen, or Delete with a confirmation.
- Surfaces: web, ios, desktop, server
- Check: select 2 → Complete → both ticked; select 2 → Delete → confirm → gone.

### ITM-10 Complete all and reopen all

- Does: List-wide, with a confirmation. Kanban cards move to Done or back to To do.
- Surfaces: web, ios, desktop, server
- Check: Complete all on a 3-item list → 3 of 3 done; Reopen all → 0 of 3.

### ITM-11 Delete completed

- Does: Removes ticked items and Done cards across the list, after a confirmation.
- Surfaces: web, ios, desktop, server
- Check: 2 ticked of 3 → Delete completed → 1 left.

### ITM-12 Group items by tag

- Does: With tags present, sections in tag-name order, then "No Tag".
- Surfaces: web, ios, desktop
- Check: 2 tagged and 1 untagged → two sections with "No Tag" last.

### ITM-13 Change an item's kind in a Multi list

- Does: Switch one item between Simple, Stepper, Calculator and Kanban, converting its state.
- Surfaces: web, ios, desktop, server
- Check: change a Simple item to Calculator → an amount control appears at 0.

### ITM-14 Reorder items by hand

- Does: Drag items into your own order, also in a list grouped by tags, where each row moves within its tag, and in a Kanban list, where each card moves within its stage. Choosing it sets the list's sort to My order. On the web it uses ui-sdk's reorder behavior; the keyboard can move a row too.
- Surfaces: web, ios, desktop, server
- Check: drag the third item to the top → the order holds after a reload and on the other surface; keyboard: move a row up → it moves and is announced.
  - phone and web: in a list grouped by tags, each row has a handle and moves within its own tag (`list/screen.spec.tsx` in the phone app); a row can't be dragged into another tag.
  - phone: in a list with handles, swipe right from the edge and from the middle (iPhone) → back to Lists; hold a row → its menu; drag a handle → the row moves.

### ITM-15 "Changed on another device" protection

- Does: Saving an edit made on a stale item says "This item changed on another device. Review it and save again." instead of overwriting. Ticks, the −/+ taps and moving a card to another stage are exempt: the latest one wins.
- Surfaces: web, ios, desktop, server
- Check: edit the same item's name in two tabs → the second save shows the message and keeps the newer name.

### ITM-16 Safe retries for adds

- Does: An add that's sent twice, after a retry or an offline replay, makes one item. Each add carries an ID made on the device.
- Surfaces: web, ios, desktop, server
- Check: server: send the same add twice → one item; web: drop the first response → the retry → one row.

### ITM-17 Haptics

- Does: Stepper ± and ticking give a light tap.
- Surfaces: ios
- Check: phone: the script ticks and steps with the haptics adapter recording → one tap each.

### ITM-18 "Create another" in the editor

- Does: The full editor has a "Create another" switch. With it on, saving clears the form for the next item instead of closing.
- Surfaces: web, desktop
- Check: turn on Create another, save 2 items → both exist and the editor stays open and empty.

## List kinds

### KND-1 Simple (site promises this)

- Does: Tick things off.
- Surfaces: web, ios, desktop, server
- Check: add and tick → "1 of 1 done".

### KND-2 Stepper (site promises this)

- Does: Each row has −/+ by its step (Eggs by 6). Counts and steps can be decimals (a 0.5 kg step, 1.5 litres) and never go below 0.
- Surfaces: web, ios, desktop, server
- Check: a new item starts at 1; set the step to 6 → + twice → 13; set the step to 0.5 → − → 12.5; − at 0 stays 0.

### KND-3 Calculator (site promises this)

- Does: An amount per row, negatives allowed ("A refund is just a minus"), with a total (LST-13). In the phone's item editor, a number that can mean two things, such as "1.500", asks which one before it saves. A row can hold how many at that amount (1 when new): set the count in the editor, or type "coffee 3 x 5.90" on the phone, and it shows 3 × 5.90. The Home Screen widget shows the product.
- Surfaces: web, ios, desktop, server
- Check: 420, 35 and −12 → Total 443; an amount of 5.9 with a count of 3 → the row says 3 × 5.90 and the total grows by 17.70.

### KND-4 Reverse signs

- Does: Flips every amount in a Calculator list (expense ↔ income), hidden rows included, after a confirmation.
- Surfaces: web, ios, desktop, server
- Check: 420 and −12 → Reverse signs → −420 and 12.

### KND-5 Kanban (site promises this)

- Does: Stages To do, Doing and Done. Web: drag between columns, or Space and the arrow keys with spoken announcements. Phone, and Kanban items in a Multi list on the web: a To do card's circle moves it to Doing and a Doing card's to Done; Done's circle is ticked and doesn't move it; the editor's Stage moves it back. In a Multi list the card keeps its place, and a tap without a connection is sent later. In My order, cards drag within their stage. A card shows its tag, unless the board is filtered to one tag.
- Surfaces: web, ios, desktop, server
- Check: web: drag a card from To do to Doing → it stays after a reload; keyboard: Space, →, Space → the card moves and is announced. Phone: tap a To do card's empty circle → it moves to Doing and the circle is half filled; tap it again → Done, ticked, and tapping does nothing; choose To do as its Stage in the editor → it is back in To do.

### KND-6 Multi (site promises this)

- Does: Each item picks its own kind in one list. An item added without a kind is Simple.
- Surfaces: web, ios, desktop, server
- Check: add one item of each kind → each row shows its own control.

## Tags

### TAG-1 Per-list tags

- Does: Create, rename and delete tags inside a list. Names are unique ignoring case. Deleting a tag untags its items. Up to 100 per list. There are no global tags and no tag colours.
- Surfaces: web, ios, desktop, server
- Check: create "Home", then "home" → "A tag already uses this name."; delete "Home" → its items have no tag.

### TAG-2 One tag per item

- Does: Set it in the editor, with a new tag made on the spot, or in bulk (ITM-9).
- Surfaces: web, ios, desktop, server
- Check: in the editor, type a new tag name → the tag is created and set.

### TAG-3 Filter by tag

- Does: Show only the items with one tag.
- Surfaces: web, ios, desktop
- Check: 2 items tagged "Home" and 1 untagged → filter by Home → 2 rows; clear → 3.

## Search

### SRC-1 Search everything

- Does: 3 or more characters. Matches list names, item names and notes, and tag names, ignoring capitals and Portuguese accents ("agua" finds "Água"). Up to 50 results, then "Refine your search to see more matches." Opening a result shows the item, even when completed items are hidden.
- Surfaces: web, ios, desktop, server
- Check: "milk" → the item with its list name; "mi" → no request; open a ticked result in a list that hides completed items → the item shows.

## Sharing

### SHR-1 Invite someone to a list (site promises this)

- Does: The owner invites a person by email address. They see the invitation after signing in with that email. Both accounts need a verified email (ACC-13).
- Surfaces: web, ios, desktop, server
- Check: A invites B's email → B signs in → B sees the invitation.

### SHR-2 Accept or decline invitations

- Does: "Pending invitations" sits at the top of Your lists, with the list name, "From {owner}", and Accept or Decline.
- Surfaces: web, ios, desktop, server
- Check: B accepts → the list appears for B with A's items; a second invite, declined → it disappears.

### SHR-3 See who's on a list

- Does: Members shows the owner and the editors.
- Surfaces: web, ios, desktop, server
- Check: after B accepts, both see the owner A and the editor B.

### SHR-4 Remove a collaborator

- Does: The owner removes one editor after a confirmation.
- Surfaces: web, ios, desktop, server
- Check: A removes B → B's next load of the list → not found.

### SHR-5 Leave a shared list

- Does: An editor leaves after a confirmation. The owner can't leave.
- Surfaces: web, ios, desktop, server
- Check: B leaves → the list is gone for B and unchanged for A.

### SHR-6 Cancel a pending invitation

- Does: The owner withdraws an invitation that hasn't been accepted.
- Surfaces: web, ios, desktop, server
- Check: A cancels → B's invitation disappears.

### SHR-7 Stop sharing

- Does: The owner removes every editor and invitation at once.
- Surfaces: web, ios, desktop, server
- Check: stop sharing → Members shows only the owner.

### SHR-8 Shared badge

- Does: Rows of shared lists say "Shared".
- Surfaces: web, ios, desktop, server
- Check: share a list → its row says Shared for both people.

### SHR-9 Roles: owner and editor

- Does: Editors add, edit and delete items, tags and attachments. Only the owner changes list settings, converts, deletes or manages sharing ("Only the list owner can make this change.").
- Surfaces: web, ios, desktop, server
- Check: server: as B, rename the list → 403 `forbidden`; add an item → saved.

### SHR-10 Email the invitee

- Does: An invitation also sends an email, in the invitee's language, with a link to Tastik.
- Surfaces: server
- Check: server: invite → the local mailer holds one email to the invitee with the list name and the owner's name.
  - Integration: the email arrives through Resend.

### SHR-11 See others' changes on refresh

- Does: Shared lists refresh on focus and with pull to refresh.
- Surfaces: web, ios, desktop
- Check: B adds an item → A switches back to the tab → the item is there.
  - phone: pull down on Your lists or an open list → lists and items added elsewhere appear; when the pull fails or there's no connection, the rows on screen stay (`lists/screen.spec.tsx`, `list/screen.spec.tsx`), through `usePullToRefresh` in `@quintal/ui/mobile`.

### SHR-12 "Shared with Me" and "Shared by Me"

- Does: Two views: lists others share with you, and lists you share.
- Surfaces: web, ios, desktop, server
- Check: A shares one list and B shares one with A → A's Shared with Me has B's list and Shared by Me has A's.

### SHR-13 Live updates

- Does: Others' changes appear on an open list without a refresh. One Cloudflare Durable Object per list holds a live connection to each open screen.
- Surfaces: web, ios, desktop, server
- Check: A and B open the same list; B adds and ticks an item → A sees both within 2 seconds without refreshing.

### SHR-14 Invited people edit for free

- Does: The owner's subscription covers a shared list. Someone invited to it sees the invitation, accepts or declines it, edits items, tags and attachments, and leaves it without subscribing. The invitation email's button opens Tastik with `invited=1`, and nothing about the person or the list: on the phone and on the web, someone signed out lands on creating their account, with a line saying a list is waiting, and someone signed in lands on Lists, where the invitation is. Accepting opens the list. On the phone, New list for someone with no plan and no list of their own opens the first run at its first question, without the account steps, then the plans; Close returns to Lists. Their own lists outside the v4 allowance, duplicates, Describe a list and Smart Add still need their own subscription. When the owner’s subscription lapses, invited editors lose write access. The owner needs paid access or an eligible v4 list to edit.
- Surfaces: web, ios, desktop, server
- Check: server: B without a subscription accepts A's invitation and adds, edits and deletes items, tags and attachments; B's new list and B's copy of A's list answer 402 `subscription_required`; A lapses → B's change answers 402 `owner_subscription_required` and A's answers 402 `subscription_required`.
  - web and phone: B with no subscription, no lists and A's invitation opens the lists, not onboarding or the paywall, accepts, sees the list open and adds an item.
  - web: `web/src/features/onboarding/invited.spec.tsx` opens the email's address signed out at 320 pixels: a new account and an existing one both reach the invitation without the first run.
  - phone: `mobile/src/features/onboarding/invited.spec.tsx` walks the email link, the account, New list, the plans and Close. `mobile/src/features/lists/new-list-screen.spec.ts` says who gets the first run from New list, and `mobile/src/features/web-links/claimed.spec.ts` where the link lands.
  - web and phone: A lapses → B's change says the list is read-only until its owner subscribes again, without the paywall; A's change opens the paywall.

## Attachments

### ATT-1 Attach files and photos to an item

- Does: Several files per item, any type, up to 25 MiB each, filename 1–255 characters. For example, screenshots on a side-project item.
- Surfaces: web, ios, desktop, server
- Check: attach two images to one item → both appear; a 26 MiB file → "too large".

### ATT-2 Take a photo or paste a screenshot

- Does: Phone: camera or photo library; an iPhone's HEIC photo arrives as a JPEG, so the web and the Mac app can show it. Web and desktop: paste, drag and drop, or a file picker.
- Surfaces: web, ios, desktop
- Check: web: paste an image into the item → an attachment is made. Phone: pick a photo from the library → an attachment is made.

### ATT-3 See an item's attachments

- Does: Name, size and who added it. The type shows as an image or file icon and the name's extension.
- Surfaces: web, ios, desktop, server
- Check: an item with 2 files → both are listed with their sizes and who added them.

### ATT-4 Open or download an attachment

- Does: Opens the file in a viewer, or downloads it.
- Surfaces: web, ios, desktop, server
- Check: open → the bytes match the uploaded file.

### ATT-5 Image thumbnails

- Does: A small preview for images up to 20 MiB.
- Surfaces: web, ios, desktop, server
- Check: upload a PNG → the item shows its thumbnail.

### ATT-6 Attachment badge on rows

- Does: The row shows a file count, and whether one of the files is an image.
- Surfaces: web, ios, desktop, server
- Check: an item with 1 image → the badge shows 1 with the image marker.

### ATT-7 Delete an attachment

- Does: Any member deletes it for everyone, after a question naming the file. The stored file is removed later.
- Surfaces: web, ios, desktop, server
- Check: delete, then Cancel → the file stays; delete and confirm → gone for both members; after the cleanup job runs, the stored object is gone.

### ATT-8 Storage cap per account

- Does: 5 GB per account, 500 MB during the free week. Files in a shared list count against the list's owner.
- Surfaces: server
- Check: server: an upload past the cap → `storage_limit_exceeded`; during the trial the cap is 500 MB.

## Import and export

### IMP-1 Bring my v4 lists into my account

- Does: Once, on the iPhone or iPad that has the v4 data, right after sign-in and before the rest of onboarding and the paywall.
  - Reads v4's local SQLite (lists, tags, items and their settings) from a copy, so the old files stay untouched.
  - With only pre-v4 data, show normal onboarding with no import offer in Settings. With mixed stores, count and import only supported v4 lists, items and tags. Leave earlier stores untouched.
  - Shows "Lists: n / Items: n" and imports them with new IDs.
  - Negative stepper values become 0, and the import says how many rows changed.
  - A second try shows the original receipt without adding the lists again.
  - Lists shared with you over iCloud aren't included; their owners import and share again.
  - A successful import with at least one list, including a previous import, keeps the account’s free allowance on every device. A new account or an empty receipt gets no allowance. Restoring lifetime Pro is separate.
  - Choose up to three owned Simple or Stepper lists. Count up to 100 items across them, including completed items, and three tags per list. Received lists do not count. Other lists stay readable and copyable. Keep excess data and allow reductions. Recheck queued changes on reconnect. Starting a share, adding attachments to owned lists, custom icons and colors, and AI still require paid access.
- Surfaces: ios, server
- Check: server: a seeded import payload → the counts match; the same payload again → the same receipt.
  - iOS simulator: a seeded v4 install → sign in → Import → the server's list, item and tag counts match the seed.

### IMP-2 Offer the import

- Does: At first launch when v4 data exists (with "Not now"), and in Settings → Preferences until it's done, for 30 days after the phone first opens this version. After the import, Settings says the lists were brought in, for 30 days.
- Surfaces: ios
- Check: iOS simulator: a seeded device after sign-in → the import offer shows; Not now → it's still in Settings.

### IMP-6 Copy a list as Markdown

- Does: `# Name`, then `- [ ]` and `- [x]` rows, Kanban stages, values, and tag, notes and link as sub-bullets. It follows Show completed. It works on a lapsed subscription.
- Surfaces: web, ios, desktop
- Check: copy a 3-item list → the clipboard matches the expected Markdown.

## AI and assistants

All AI goes through one integration built on TanStack AI, with Anthropic as the provider (AI-10). Every check uses the local adapter.

### AI-1 Connect an AI assistant (site promises this)

- Does: An assistant connects to Tastik's MCP server with OAuth. The consent screen "Connect Tastik" lets the person choose read only, or read and change. The site's Connect an assistant page gives the address and the steps, and How to connect, in Assistants (Settings on the phone, Account on the web), opens it in the person's language.
- Surfaces: web, ios, desktop, server, site
- Check: server: an MCP client completes OAuth with read only → reads work and writes are refused; with read and change → writes work.
  - web: the consent screen shows both choices in both languages.
  - site: verify-site --app tastik: `/assistants` and `/pt-BR/assistants` show the connector address, Copy turns into Copied, and the page ends with a link to `/llms.txt`.

### AI-2 Assistant makes a list from a message (site promises this)

- Does: One tool call creates a list with its items and tags.
- Surfaces: server
- Check: server: an MCP client calls create list with 3 items and a tag → the list exists with them.

### AI-3 Assistant adds, changes and ticks items (site promises this)

- Does: Tools add items, change them and tick them.
- Surfaces: server
- Check: server: add 2 items, rename one, tick the other → the list shows the changes.

### AI-4 Assistant attaches a file (site promises this)

- Does: The assistant uploads a file to an item, through a short-lived upload link.
- Surfaces: server
- Check: server: request an upload link, upload a PNG → the item has the attachment.

### AI-5 Assistant finds anything you keep (site promises this)

- Does: Search tools over lists, items and tags.
- Surfaces: server
- Check: server: search "milk" through MCP → the same results as SRC-1.

### AI-6 Disconnect an assistant

- Does: Settings → Assistants on the phone, and Account on the web, list connected assistants. Disconnect revokes their access.
- Surfaces: web, ios, desktop, server
- Check: disconnect → the assistant's next call is refused.

### AI-7 Smart Add

- Does: A messy note ("milk, a dozen eggs, 2 coffee 8.90") becomes typed items with values. If the model fails, it becomes one plain item and the app says AI features aren't available right now. Each account has a monthly cap.
- Surfaces: web, ios, desktop, server
- Check: server: the local model returns 3 typed items → 3 items with their values; a model error → one plain item; past the cap → `ai_limit_reached`.
  - web and phone: the same three cases from quick add, the last naming the day the cap resets and keeping the note.
  - web: Smart Add is a mode in quick add. While it is on, Enter or Add sends the note to Smart Add; while it is off, they add one plain item.
  - phone: the Organize button shows only for a note the phone can't split by itself, or for several items in a list with tags. It rewrites the note as items to check before Add, and the same button goes back to the person's own words. A model error keeps the note and says AI features aren't available right now.

### AI-8 Describe a list

- Does: A short chat puts a new list together. "Packing for a beach weekend" becomes a name, kind, icon and 4–12 items, with a question back and answers to tap. Each message changes the list. Nothing is saved until Create list.
- Surfaces: web, ios, desktop, server
- Check: the local model answers a list → it shows under the reply; a second message sends the list so far and the last reply; Create list saves it once and opens it with its items.
  - web and phone: while the model thinks, a moving bar shows the current step and no other message is sent.
  - web and phone: a message about something else gets a reply and leaves the list as it was.
  - web: a click outside the window, once there is a message → Discard changes?; Keep editing keeps the chat and its list.
  - web and phone: a model error → AI features aren't available right now, with Try again, and the list can be made by name; once there is a list, it stays. Past the cap → the day the cap resets.
  - server: the older `describe-v1` still makes a list from one description, for apps released before the chat.

### AI-9 Dictation in the add field

- Does: A mic button fills quick add. The phone uses its own speech recognition, so audio never reaches the server. Web and desktop use the browser's speech recognition and hide the button where there is none. The first tap on the phone only asks for the microphone, and the next one listens. A message such as "Nothing was heard" goes away after five seconds.
- Surfaces: web, ios, desktop
- Check: phone and web: the local speech adapter returns "milk" → quick add holds "milk"; with no speech support → no mic button.
  - desktop: Electron's browser has no speech service, so the desktop app shows no mic button.

### AI-10 Ask before AI, and turn it off

- Does: An account's first Smart Add, Organize or Describe a list on a device asks first to allow AI features, saying that a third-party AI service gets what is sent (what was typed, for Smart Add the list's name, kind and tag names, and for Organize the names of the items, the list's name and its tag names), with a link to the Privacy Policy. Not now sends nothing. Allow sends it and that account isn't asked again on that device. AI features (Settings → Preferences on the phone, Account on the web) turns them all off: Smart Add, Organize and Describe a list disappear, and turning them back on asks again.
- Surfaces: web, ios, desktop
- Check: web and phone: with nothing allowed, Smart Add, Organize and Describe a list → the question; Not now → no AI request; Allow → the request goes and the next one doesn't ask. AI features off in Account → no Smart Add button, no Organize and no Describe a list; on again → they return and ask first.

### AI-11 Organize what is already in a list

- Does: Organize in an item's menu, and Organize items in the list's menu, propose a short name with the rest in the notes, a link in its field and an existing tag. Nothing changes until the person accepts, and Undo brings everything back until they leave the list, add something or organize again. The list shows only what would change, and an unticked item stays as it is. Completed items are left out of a whole-list run. The model gets the list's name, its tag names and the names of the items that need work. Notes are never sent and links are taken out first, though a plain site name such as "vet.com" can stay in a name. The app builds the notes from the person's own words. Each 50 items use one AI request, up to 500 items at a time. More than one request asks first.
- Surfaces: web, ios, desktop, server
- Check: server and client: the shared organize suite → a made-up word, tag or item number changes nothing; someone's newer edit wins over accepting and undoing; ticks, counts and order stay; a run the month can't finish is refused with `ai_limit_reached` and uses nothing; a part that fails gives its use back.
  - web and phone: untick one of two items and accept → one item changes, and Undo restores it. An item changed meanwhile keeps the change, and the note says so.
  - web and phone: 51 items that need work → a question says it may take a moment. Nothing that needs work → it says so. No message counts AI requests, and only someone who reaches the monthly limit sees it, with the day it resets.

## Widget, Siri and Shortcuts

### WGT-1 List widget on the Home Screen (site promises this)

- Does: Pick a list, or leave it on the one changed last. The widget shows its rows by size, in the person's order. Tick, step ± and advance a Kanban card from the widget (To do to Doing, Doing to Done; a Done card has none); "+" opens quick add. On the Lock Screen it shows how far along the list is. Signed out, with no lists, with the list gone or read-only, one sentence says so and nothing can be changed. A change made offline shows at once and is sent before the widget next reads the lists.
- Surfaces: ios, server
- Check: server: `widgetSnapshot` in the client's widget suite: order, hidden items, the total, the limits, shared lists and a lapsed plan.
  - phone: `app.config.spec.ts` ties the widget to the app's App Group, session, colours and routes; `add-item.spec.tsx`: the link behind "+" focuses quick add. The app's build on the Mac compiles the widget.
  - iOS simulator: add the widget for a seeded list → it shows the rows; tick one → the server has it ticked. Tick one with no connection → it stays ticked; back online, reload → the server has it. Sign out → "Open Tastik to sign in".

### SIRI-1 Add an item by voice (site promises this)

- Does: "Add to Tastik" or "Add an item in Tastik" asks "Which list?" and "What item?", then says "Added." "Add to {list} in Tastik" asks only for the item. It offers the list changed last first. Signed out, offline, read-only and with the list gone, Siri says so in one sentence.
- Surfaces: ios
- Check: phone: `app.config.spec.ts`: Siri's phrases in Swift are the app's wording in both languages, and every sentence it says exists.
  - iOS simulator: run the Add Item shortcut with a list and "milk" → the item exists.

### SIRI-2 Open a list by voice (site promises this)

- Does: "Open {list} in Tastik" opens it; "Open a list in Tastik" asks which one. Siri knows a new list after the app has loaded it.
- Surfaces: ios
- Check: iOS simulator: run the Open List shortcut → that list opens.

### SIRI-3 More Shortcuts actions

- Does: Create a list, add several items, read what's left on a list, tick an item, set a count, move a card, rename an item and rename a list. An item is named by its words, and the action asks which one when several match.
- Surfaces: ios
- Check: iOS simulator: run each action once against a seeded list → the server shows each change.

### SIRI-4 Spotlight and Apple Intelligence

- Does: The 100 lists changed last show in iPhone search by name, and a tap opens the list. Signing out takes them out.
- Surfaces: ios
- Check: phone: `app.config.spec.ts`: a tapped list goes to the app's own route.
  - iOS simulator: search Spotlight for a list name → the list; tapping it opens the list.

## Settings

### SET-1 Settings

- Does: On the phone: the name and email, Subscription, Assistants, Preferences (AI features, and Import on iOS), Help (Contact support, Rate Tastik, Share Tastik, Privacy Policy, Terms of Use) and Sign out.
- Surfaces: web, ios, desktop
- Check: open Settings → every row opens its destination.

### SET-2 Rate Tastik and the review prompt

- Does: A Rate Tastik row in Settings → Help, and an automatic review prompt after 10 actions on 7 different days, at most once every 180 days.
- Surfaces: ios
- Check: phone: the local review adapter records one prompt after the 10th action on the 7th day, and none again inside 180 days.

### SET-4 English and Brazilian Portuguese, following the device

- Does: Every screen and every email (reset, verification, invitation) comes in en and pt-BR.
- Surfaces: web, ios, desktop, server, site
- Check: device or browser in pt-BR → the screens use the pt-BR words (Simples, Contador, Calculadora, Kanban, Misto); a reset email for a pt-BR account is in Portuguese.

### SET-5 Light and dark follow the system

- Does: No switch in the app.
- Surfaces: web, ios, desktop
- Check: emulate dark → the dark theme applies.

## Onboarding

### ONB-1 New onboarding

- Does: Someone signed out opens on a first-run flow (approved by the owner on 2026-12-05, account step on 2026-12-07): the welcome (every list in one place, synced everywhere), where a Packing list ticks itself off one item at a time while the tally counts to five, then starts again (with reduced motion it shows the finished list and stays still; screen readers skip it, since the title says the same), with Get started and an "I already have an account" button under it; "What will your first list be?", which Tastik sets up; "Try your <list> list" with that list's starter items working as in a real list of its kind (tick an item, change a count, move a card along, or tick a cost to take it off the total), where Continue says "Try it once to continue." until the person changes something in the list they picked (picking another list after going back asks for a new try), and nothing changed here reaches the saved list; three more questions (who else will use it, with "People you invite edit for free"; what gets in the way today, pick any or none; how you found Tastik), a short "Setting up your <list> list" step where the list's starting items appear one at a time while the tally in its header counts them (all at once with reduced motion; screen readers skip the panel), under "How Tastik helps with what you picked" with up to three lines from what gets in the way (the store line says "Tick things off as you go" for Just me), or, when nothing was picked, two lines for the kind of list and who it's ready for, the starter list itself, "Your <list> list" (Groceries is a Stepper list with counts): rename it and its items, remove items, add new ones, then "Save my list"; the edits stay on the device, leaving and coming back keeps them, and a different first list answer starts that list fresh. Then "Save your list": Apple, then Google, then email, opening on creating an account, with "I already have an account" to sign in instead (new accounts start here, or on the phone from an invitation email, SHR-14). A new email account goes on to Check your email, a step of the first run's bar whose Back uses a different email; Apple and Google go straight on. Then the paywall itself, as the first run's last step, with the yearly plan's free week, bought signed in: a purchase, a restore on the phone, or "I already subscribed" on the web finding a subscription finishes the first run and sends `onboarding_completed`, and the lists open once the server confirms the subscription; while signed in, the phone's header has an Account button and the web keeps its account menu. The step, the answers and the sign-in method stay on the device and never reach the server. Each step sends its funnel event to PostHog, never the email; the only answer it carries is how the person found Tastik, as one of the codes of the shared `foundUsQuestion`: the event schema in `@quintal/onboarding` accepts an answer only from `found_us` and only with those codes, and a flow can't change that question; the account step reports `onboarding_account_completed` with the method as a code once the account exists, before its email is confirmed, and Check your email reports `onboarding_step_viewed` with kind `confirm`. A device that quit at the account step reopens there; an account made there that isn't confirmed yet reopens on Check your email inside the first run; one that reached the paywall reopens on it. Signing in through the welcome's I already have an account skips the questions: subscribed → the lists, unsubscribed → the paywall, a pending invitation → the lists. Signing out forgets the device's answers and returns to the welcome, except for an account that was never confirmed: "Use a different email" on Check your email returns to the account step with the answers and the list kept. No rating prompt.
- Surfaces: web, ios, desktop
- Check: web: `web/src/features/onboarding/screen.spec.tsx` at 1280 and 320 pixels, in English and Portuguese: walk from the welcome through the first list question (with a missing answer), the try step (Continue before trying shows "Try it once to continue."; a tick clears it and a count changes), the other three questions (with Back), the setting-up step (its items appear one per beat with their starting counts, not the tried ones, then the help line for the picked answer), the starter list (its counts are the starting ones, not the tried ones; rename an item to typed words, remove one, add one, Save my list → the device holds exactly that) and Save your list with a new email, Check your email as step 10 of 11, confirm it, into the paywall at step 10 of 10, which keeps the device at that step, and buy → the first run finishes once, after `purchase_completed`, the device forgets it, the onboarding events arrive in order, only `found_us` carries its answer, as a code, and none carries another answer, the email or the typed item name, and no error report does either. Try Counts and habits, go back and pick Home projects → Continue asks for a try again. Quit at the account step → reopens there; signed up but not confirmed → reopens on Check your email inside the first run, with no account menu; an invited person confirming there → the invitation, with no paywall step; signed in with the device at the paywall → the paywall; the welcome's I already have an account with a subscribed, unsubscribed or invited account; sign out → the welcome with no answers and no edited list. Signing in at the account step with "I already have an account" reports `onboarding_account_completed` with method `email` and opens the paywall, on the web and the phone. At the paywall step, "I already subscribed" finding a subscription bought elsewhere finishes the first run and opens the lists, in the page and with the desktop's browser checkout.
  - phone: `mobile/src/features/onboarding/screen.spec.tsx` and `paywall/entry-gate.spec.tsx` in English and Portuguese: the same walk with the same edits, a new try for a list picked after going back, Check your email as step 10 of 11 (I've confirmed before the link says it isn't confirmed yet), reopening there while unconfirmed, buying, restoring, or restoring after subscribing elsewhere at the paywall step finishing the first run once with no trip to `/subscribe` (even when the lists are still reloading as they open; a loading state covers the paywall while the server is asked, in `packages/subscriptions` `store-paywall.spec.tsx`), resume at the account step, the welcome's I already have an account, and sign out forgetting the answers and the edited list.
  - client: `client/src/features/onboarding/flow.spec.ts`: the first lists' order and kinds, what gets in the way may be left empty, the help lines (at most three, only from what was picked, the store line by who uses it), the setting-up words (the help lines when something was picked, else the kind of list and who it's ready for) and the starter list words in both languages. `starter-list-draft.spec.ts`: the list starts in the person's language with its counts; renaming, removing and adding change what is saved, trimmed and without empty rows; a list with no name or a name over 120 characters isn't saved; a saved list comes back only while the first list answer is the same.
  - shared: `packages/onboarding` specs: the account and tip steps' order rules, resuming, and the account step's events on the phone and the web. `events.spec.ts`, `flow.spec.ts` and `journey.spec.ts`: an answer reaches an event only from `found_us`, as one of its shared codes, a flow can't redefine `found_us`, and a refusal never names the refused value; the web analytics refuse any other answer (`web/src/integrations/analytics/testing.ts`).
  - verify-web --app tastik and verify-mobile --app tastik: walk the welcome to the paywall in both languages, light and dark. Apple and Google can't finish on the emulator; the local adapter covers them.

### ONB-6 The starter list is made once, after the purchase

- Does: The list someone shapes in the first run waits on the device, with the id the device gave it, until the account has a subscription. Then the app sends it once and forgets it. An account gets one starter list: the same list sent again, or another device's list, returns the list made first, and two devices finishing at the same moment still make one. A starter list the person deleted isn't made again. A request that fails keeps the list on the device for the next open, and a purchase completed while the app was closed is picked up then. Nothing reaches the account before the purchase. After the purchase, Lists waits while the list is made, then opens it with "Your free week has started. We'll email you on day 5, before anything is charged." (only in the free week) or "You're subscribed. Your list is ready.", and "Add anything. Type a few things at once and Smart Add splits them." When it doesn't reach the account, Lists says "Your first list didn't reach your account." with Try again, and the device keeps it; a list the account can never make is forgotten instead of tried on every open. An account without a subscription keeps it on the device and sees nothing; an account that was already subscribed gets the list it just edited beside its others.
- Surfaces: server, web, ios, desktop
- Check: client: `client/src/features/lists/adapters/http-starter-list.spec.ts`, against the real server: items keep their order and counts; a repeat, a second device and two devices at once each leave one list; a deleted starter list answers `starter_list_made`; an id in use answers `id_taken`; no subscription answers `subscription_required` and makes nothing; items that don't fit the list's kind are refused; each of the five first-run lists, with an item renamed, one removed and one added, is made. `client/src/features/onboarding/starter-list.spec.ts`: a purchase completed while the app was closed, a failed request kept for the next open, an answer lost after the list was made, a deleted starter list forgotten, the query making it once into the cache, and a list the account can never make forgotten.
  - web and phone: `web/src/features/onboarding/after-purchase.spec.tsx` and `mobile/src/features/onboarding/after-purchase.spec.tsx`, in English and Portuguese: the list opens once with the free week or subscribed line and the Smart Add hint; a failed request shows the note and Try again makes it; no subscription shows nothing (phone); an account already subscribed (web); leaving and coming back keeps the edits, and another first list answer starts fresh (web). The server's `starter_lists` table holds one row per account, written in the same batch as the list.

### ONB-5 Try a list on the site (site promises this)

- Does: One demo per kind. You can tick, step, edit amounts, add and drag. In the trip, a Multi list, the Kanban item has the app's stage circle: it moves the item on and stops at Done. A ticked cost comes off the total, with the app's own rule (LST-13). "Try it. Nothing here is saved."
- Surfaces: site
- Check: verify-site --app tastik: drag a kanban card, step Toilet paper +4 → the progress and total update; in A trip, Book the cabin's half-filled circle → Done, ticked, and pressing again does nothing (`try-a-list/list.spec.ts`); in Splitting a bill, which opens at Total 53.50 with Meat ticked, tick Charcoal → Total 18.50; reload → reset.

## Platform

### PLT-1 One Worker serves `/api` and the web app at `/app`

- Does: Deep links like `/app/lists/<id>` load directly. Each environment has one Worker: local per run, Preview's at `preview.tastik.fabiofiorita.com`, and production at `tastik.fabiofiorita.com`.
- Surfaces: web, server
- Check: web: load `/app/lists/<id>` directly → the list, or sign-in and then the list.

### PLT-2 iPhone and iPad app (site promises this)

- Does: The Expo app, with a layout for iPad. It ships as the update of the existing App Store app (`com.fabiofiorita.Tastik`). Tastik Preview (`com.fabiofiorita.tastik.preview`) installs beside it, with its own server, lists, session, widget, Siri actions and links.
- Surfaces: ios
- Check: iOS simulator, iPhone and iPad: sign in, open a list, add an item. On iPad, an open list has your lists beside it and choosing another opens it in its place; Back goes to Your lists; in split-screen at a narrow width it is the phone layout. Android tablet (verify-mobile): the same at full width, portrait and landscape.
  - phone: `app.config.spec.ts`: Production and Preview each have their own name, bundle IDs, App Group and link scheme.
  - iOS simulator: with both installed and signed in to different accounts, each widget shows its own lists, and `tastik://` and `tastik-preview://` links each open their own app.

### PLT-4 Mac app (site promises this)

- Does: Electron wraps the web app on macOS. The session is encrypted on disk, and links open in the browser.
- Surfaces: desktop
- Check: verify-desktop --app tastik: sign in; the session survives a restart; an external link opens in the browser.

### PLT-16 The Mac app updates itself

- Does: The packaged Mac app checks GitHub on launch, every six hours and when opening Account. It downloads newer Tastik releases in the background and installs on quit. Account shows the running version and offers "Restart now" when ready or "Try again" on failure. Tastik Preview, a second app with its own server and data, takes every new Preview build the same way.
- Surfaces: desktop
- Check: Exercise PLT-16 with the controlled release list in the desktop verification skill. Check another product, drafts, old versions, a failed download, retry, voluntary restart and normal quit. Reopen to verify the version and no repeat download. Check the signed Mac app separately for installation and session continuity.
  - verify-desktop --app tastik: an AppImage packaged with `--releases` at a served feed finds the newer build, downloads it and restarts into it, still signed in.
  - Integration: a notarized Mac build of the previous version updates to the new release on an Apple silicon Mac, still signed in; opened from a mounted DMG or from Downloads, it says to move Tastik to the Applications folder.

### PLT-6 Lists on every device (site promises this)

- Does: The server keeps the lists, so every device sees the same ones.
- Surfaces: web, ios, desktop, server
- Check: add an item on the phone → the web shows it.

### PLT-7 Read lists offline

- Does: The apps keep the last copy of each list they showed. With no connection, lists open with a calm "You're offline" note. The web app has a service worker, so `/app` opens without a connection.
- Surfaces: web, ios, desktop
- Check: web: open a list, go offline, reload → the list shows with the note. Phone: the same with the network off.

### PLT-8 Keyboard shortcuts

- Does: New list, new item, find, save, refresh and Escape to close.
- Surfaces: web, desktop, ios (iPad keyboard)
- Check: web: press N on Your lists → the new-list field has focus; ⌘F or Ctrl+F → search; R → the lists and the open list fetch what changed elsewhere, without reloading the page (`search/search-dialog.spec.tsx`; the desktop runs the same web app). iPad keyboard: not built yet, it needs a native module (see the PLT-8 pull request).

### PLT-9 App deep links

- Does: `tastik://lists/<id>` opens a list in the phone and desktop apps, and `tastik-preview://lists/<id>` in the Preview ones. A bare `tastik://` brings a running phone app forward where it was. A link the phone app has no screen for opens its first screen instead of "Unmatched Route".
- Surfaces: ios, desktop
- Check: phone: open `tastik://lists/<id>` → that list. Desktop: the same link → that list. Phone: `tastik://nowhere` → the first screen.

### PLT-10 Web links open the apps

- Does: On an iPhone or iPad with Tastik installed, a tapped link to `/app`, `/app/` or `/app/lists/<id>` on tastik.fabiofiorita.com opens the app (Universal Links). The same link on preview.tastik.fabiofiorita.com opens Tastik Preview. Your lists opens on the first screen and a list opens on that list. Every other address stays in the browser: sign-in and email links under `/api`, Connect an assistant, Subscribe, Account, Reset password, Sign in, Sign up, Check your email and the site. Someone signed out lands on the welcome and, after signing in, on Your lists, not on the list. Someone without access to the list sees that it's gone, with Back to your lists. Tastik's links open Tastik on a Mac that has it in Applications too, when another app opens them. The browser decides about a link clicked inside it.
- Surfaces: ios, desktop, server
- Check: server: `/.well-known/apple-app-site-association` claims exactly those paths, for Tastik on its server and for Tastik Preview on Preview's, and none of the web-only ones (`server/src/app.spec.ts`). Phone: `app.config.spec.ts` lists `applinks:` for both hosts, and `features/web-links/claimed.spec.ts` maps each claimed path to an existing screen. iPhone, production or Preview build: tap a list link in Notes or Messages → the app opens on that list; tap an invitation email's button → the app opens on Your lists with the invitation; tap a reset-password email link → Safari. Mac, signed build in Applications: click a list link in Notes → that list, with the app open or closed.

### PLT-11 Analytics and error reporting

- Does: PostHog through two separate integrations, not tied to the account. Release builds refuse the local adapters.
- Surfaces: web, ios, desktop, site
- Check: a production build with the local adapter fails; create a list → a `list_created` event is sent with its `kind` and `created_via` (`manual`, `describe`, or `siri` on the iPhone); send an invitation → `invitation_sent`, without the email address.
- Check: phone and web: each answer from Smart Add, Organize or the list chat → one `ai_used` event carrying only `feature` (`smart_add`, `organize`, `list_chat`).
- Check: phone and web: a purchase that fails → one `purchase_failed` event with nothing in it. A sign-in or a new account that fails → one `sign_in_failed` event carrying only `method` (`apple`, `google`, `email`) and `code`, our own error code. Cancelling either records nothing.
- Check: server: an account email that can't be sent → one error report naming its kind, without the address (`apps/capshug/server/src/worker.spec.ts`).
- Check: iPhone: tick an item in the widget and run an action with Siri or Shortcuts, then open the app → two `shortcut_used` events, `via` `widget` and `siri`, without the list or the item. They wait on the phone until the app opens (`packages/apple`, `native.spec.ts` and `KitTests.swift`).
- Check: web: reopen the app → its events keep the same anonymous ID from browser storage, with no cookie and no person profile; the site keeps nothing.
- Check: site: open `/?from=instagram` → `page_viewed` carries `source: instagram`; without `from`, the source is a fixed word for the referring site and never its address.

### PLT-12 Marketing site

- Does: Home, privacy, terms, support and the Connect an assistant guide in en and pt-BR, `/llms.txt`, and a sitemap with hreflang. The copy matches what ships: sign-in with Apple, Google or a password, no emailed codes.
- Surfaces: site
- Check: verify-site --app tastik: `/`, `/pt-BR`, `/privacy`, `/terms`, `/support` and `/assistants` load in both themes and at both widths; privacy and terms describe password, Apple and Google sign-in.

### PLT-13 Support by email

- Does: Settings links to the support address.
- Surfaces: web, ios, desktop, site
- Check: Settings → Support opens a mail draft to the support address: phone (`packages/auth/src/mobile/settings.spec.tsx`; with no email app it says where to write), web Account and desktop, which hands the email link to the system (`desktop/testing/window.spec.ts`). The address comes from `supportEmail` in `@tastik/i18n/site`, which the site uses too. Privacy and Terms still open the site.

### PLT-14 Install the web app

- Does: The browser offers to install Tastik, so people on Windows and Linux get an app window and an icon. It has the name, icons and colours of the app.
- Surfaces: web
- Check: web: the manifest loads with name, icons and `display: standalone`, and Chrome reports the app as installable.

### PLT-15 Tick, step and add offline

- Does: With no connection, ticks, steps and adds work and wait on the device. When the connection returns they're sent in order. On a connection that keeps failing, or while the server is busy, they keep trying. One that makes the server crash ten times is dropped, so the rest can go. A tick or step sent later replaces one made meanwhile. Everything else waits for a connection.
- Surfaces: web, ios, desktop, server
- Check: web: go offline, tick an item, step another, add one → back online → the server has all three; reload → still there. Phone: the same with the network off, then the app relaunched before reconnecting.

### PLT-17 Update required

- Does: The phone app and the Mac app send their version with every request. When it's below the minimum in Tastik's version file, the server answers `app_update_required`. The app then shows only "Update Tastik", with one button: the App Store on the phone, the download page on the Mac. Someone signed in also sees Sign out and Delete account below it, the same steps as in Account. Ticks, steps and adds waiting on the device stay there and are sent once the app is updated, if that happens within 7 days. A browser, a request with no version, sign-out and account deletion are never blocked, and a network error never shows the screen.
- Surfaces: ios, desktop, server
- Check: server: a version below the minimum gets 426 with the code, signed in or not; sign-out and account deletion don't. Phone: a development build against a local server with the minimum raised → tick an item → the screen in both languages, the button opens the App Store; lower the minimum and relaunch → the server has the tick. On the screen, Sign out signs out, and Delete account deletes after both confirmations. Mac: the same against the local server → the button opens the download page, and Sign out and Delete account work.

## Later

Not in the first release:

- **IMP-7 Export the whole account:** a JSON or CSV download of every list.
- **WGT-3 Control Center controls:** Add Item and Open List.
- **SIRI-5 More for Siri and search:** items in iPhone search, and Siri acting on the list on screen.

## Appendix: v4 data to the server (for IMP-1)

| v4 SQLite                                                         | Server                            | Note                                                                                  |
| ----------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------- |
| `lists.name`, `type` (simple, calculator, stepper, kanban, multi) | list name, kind                   | A blank name becomes "Untitled List".                                                 |
| `lists.icon` (SF Symbol), `color` (hex integer)                   | icon, colour                      | Symbols map to the Lucide set; colours to the nearest of the palette.                 |
| `lists.status` (active, archived)                                 | —                                 | Archived lists start unselected. Earlier imports lost this flag.                      |
| `lists.sort_by`, `sort_ascending`, `show_completed`               | per-person list preferences       | LST-11, LST-14                                                                        |
| `lists.hide_checkbox`, `show_total`                               | list settings                     | LST-12, LST-13                                                                        |
| `list_tags.name`                                                  | tag                               | Duplicates merge, ignoring case.                                                      |
| `items.name`, `notes`, `url`, `tag_id`                            | item fields                       | `tag_id` isn't a foreign key in v4; a dangling tag is dropped.                        |
| `items.type` (Multi only)                                         | item kind                         |                                                                                       |
| `items.completed`; `status` (todo, in_progress, done)             | ticked; stage (todo, doing, done) | `in_progress` becomes `doing`.                                                        |
| `items.value`, `step` (REAL)                                      | count and step, or amount         | Decimals carry over; a negative count becomes 0 and is counted in the import summary. |
| `created_at`, `updated_at` (Unix ms)                              | timestamps                        | Kept.                                                                                 |
