# Capshug first-release checklist

This file is temporary. Each entry is one feature of the first release, with the check that proves it. The release is done when every check passes. Then this file is deleted.

## How to read an entry

- **Surfaces** say where the feature ships:
  - **ios:** the Expo app on iPhone and iPad, iOS 27 or later.
  - **server:** the API under `/api`, on a Cloudflare Worker.
- **Checks** are scripted and use the local adapters unless they say otherwise:
  - **server:** a spec against a local Worker.
  - **phone:** a screen spec in the browser (`mobile/src/**/*.spec.tsx`), plus a walk on the Android emulator with the verify-mobile skill. Android doesn't ship; the emulator is the everyday check for what the phone app shares across platforms.
  - **iOS simulator:** for what only iOS has: AlarmKit, widgets, Siri, Spotlight, Apple's native sign-in and the import of the old app's data on the phone. These run on one simulator at a time.
  - **Device:** a real iPhone, for critical alerts and push delivery.
  - **Integration:** the same behavior with a real vendor account (Apple, Google, RevenueCat sandbox, Resend). Run it before release. Only the production server sends email; the others keep it for you to read.
- An entry checks every surface it lists. A check line that names one surface applies to that surface; the rest run the same flow.

## Accounts and sign-in

### ACC-1 Sign in with Apple

- Does: One tap creates the account or opens it. Hide-my-email addresses work.
- Surfaces: ios, server
- Check: server: POST a stubbed Apple ID token → session, and `GET /api/auth/get-session` returns the account; a second sign-in returns the same account.
  - phone: the Apple button signs in with the local adapter, and a closed sheet stays on sign-in (`sign-in/screen.spec.tsx`).
  - Integration: a real Apple ID on Capshug Preview → Today opens.

### ACC-2 Sign in with Google

- Does: One tap creates the account or opens it with a Google account.
- Surfaces: ios, server
- Check: server: a stubbed Google ID token → session.
  - phone: the Google button signs in with the local adapter.
  - Integration: a test Google account → Today opens.

### ACC-3 Sign up and sign in with email and password

- Does: Create an account with an email and a password at the first run's account step, then sign in with them. Sign in only signs in. A wrong password says so without revealing whether the email exists.
- Surfaces: ios, server
- Check: phone: sign up with a fresh email → Check your email; open the emailed link → Email confirmed (an old or broken link → This link has expired), back in the app I've confirmed → the paywall (the first run comes before the account, ONB-1); sign out; a wrong password → error; the right password → Today. An unconfirmed email never reaches the paywall or Today; it waits on Check your email, inside the first run when this device reached its account step (ONB-1) (`packages/phone` `entry.spec.ts`, `verify-email/screen.spec.tsx`, `onboarding/screen.spec.tsx`, server `accounts/accounts.spec.ts`).

### ACC-4 Reset a forgotten password

- Does: Someone who forgot the password gets a reset link by email and sets a new one. The email comes from `Capshug <account@capshug.fabiofiorita.com>` through Resend.
- Surfaces: ios, server
- Check: server: request a reset → the local mail adapter holds a link → POST a new password → the new one signs in and the old one fails.

### ACC-7 Add a way to sign in

- Does: Settings → Sign-in and security lists the ways the account signs in (Apple and Google as cards with Connected or Connect, and the password row) and adds a missing one. The account's email stays the same, even when the added Apple or Google account uses another address. An Apple or Google account that already has its own Capshug account is refused with a sentence that says to keep using the current sign-in method; nothing is merged. "Create a password" sends the reset link (ACC-4) to the account's email; for a Hide My Email account it says the link goes to the address the person uses with Apple. An account with a password changes it in Sign-in and security by typing the current password and a new one; every device stays signed in.
- Surfaces: ios, server
- Check: server: signed-out sign-in keeps matching by email exactly as before, and adding needs a session, refuses an identity another account holds, is rate limited, and revokes an added Apple identity on Delete account (`packages/auth/src/server/sign-in-methods.spec.ts`).
  - phone: add Google, the refusal sentence, the password through the reset email, a password for Hide My Email worded around Apple, in both languages (`packages/auth/src/mobile/sign-in-methods.spec.tsx`).
  - Integration: Connect Apple on Capshug Preview opens the native sheet and the Apple card turns to Connected; with a password, Change password opens its own view.

### ACC-5 Sign out

- Does: Ends this device's session and stops this device's reminders. Signing out another device from Settings → name → Devices, or all the others, stops their reminders too. Resetting a forgotten password signs every device out and stops all of their reminders.
- Surfaces: ios, server
- Check: phone: Sign out → the welcome, with the device's first-run answers forgotten; server: `GET /api/devices` no longer lists the device. Server: after Sign out of other devices, `GET /api/devices` lists only this phone; after a password reset, a fresh sign-in's `GET /api/devices` lists none of the old devices (`apps/capshug/server/src/features/reminders/signed-out-devices.spec.ts`).

### ACC-6 Delete account

- Does: Confirmed twice. It deletes every medicine, dose, refill and device, ends all sessions and revokes Sign in with Apple tokens. Apple requires it in apps that create accounts.
- Surfaces: ios, server
- Check: server: DELETE the account → `GET /api/auth/get-session` returns no session and the account's rows are gone from the local D1. An Apple-signed account's refresh token is revoked at the stubbed Apple (`packages/auth/src/server/social-sign-in.spec.ts`).
  - phone: Settings → Sign-in and security → Delete account → the welcome.

## Subscription and paywall

New customers need a subscription. The yearly plan offers a free week to eligible customers.

### SUB-1 Hard paywall

- Does: New customers see the paywall. An account with a successful import of at least one medicine keeps basic tracking on every device, including earlier imports. Up to two non-archived medicines, it can manage medicines, record and correct doses and keep dose reminders. Paused and finished medicines count. Above two it keeps existing reads and reminder grace and can choose what to archive or subscribe. Nothing is selected or deleted automatically. Stock management, new PDFs and new AI text or drafts still require a subscription for these accounts. Existing reports and saved text remain readable.
- Surfaces: ios, server
- Check: server: no entitlement → `GET /api/medicines` succeeds, and `POST /api/medicines` returns 402.
  - phone: a server where the account isn't subscribed → the paywall; it subscribes → Today opens.
  - phone and server: skip or fail the import → no benefit. Retry successfully with three medicines → archive one by hand → Take, Skip and Undo work. Adding or restoring a third, changing stock and generating a PDF still open the paywall. Sign in on another phone → the same benefit.

### SUB-2 Yearly plan with the first week free

- Does: US$19.99 a year (R$ 79,99 in Brazil) with a 7-day free trial.
- Surfaces: ios, server
- Check: the local purchases adapter offers the yearly plan with a trial → the paywall reads "…a year, first week free".
  - Integration: the RevenueCat sandbox offering shows the trial.

### SUB-3 Monthly plan

- Does: US$3.99 a month (R$ 19,90 in Brazil), with no trial.
- Surfaces: ios, server
- Check: local adapter → buy monthly → Today opens.
  - Integration: a sandbox purchase → the server shows the plan active until one period out.

### SUB-4 RevenueCat paywall on the phone

- Does: The phone shows RevenueCat's own paywall.
- Surfaces: ios
- Check: phone: an unsubscribed account → the RevenueCat paywall shows both plans.

### SUB-5 Recognize linked purchases without claiming store receipts

- Does: After email verification, the account's active entitlement opens Today after any import offer. Settings shows lifetime access only for active access with no expiry. An unlinked purchase requires Restore purchases, on the paywall or right after the import offer. Settings → Subscribe or restore purchases opens it even with basic tracking.
- Surfaces: ios, server
- Check: server: a RevenueCat stub returning a lifetime entitlement → active with no expiry.
  - mobile: on the same phone, switch from paid A to inactive B and back, with old medicines and on a clean device. Signing in, importing, skipping, retrying and reopening never claim a store purchase. Basic tracking follows SUB-1.
  - Integration: with a sandbox purchase, check the signed-in account before choosing Restore purchases. Verify the refreshed plan and the resulting entitlement on both accounts.

### SUB-6 Restore purchases

- Does: Brings back a purchase made on another device or before reinstalling. When the store holds no subscription or the restore fails, the server is asked before anything is said, so a subscription bought elsewhere opens Today (SUB-7). If the server sees none either, the paywall says "Capshug doesn't see a subscription on this account yet." or that the restore failed, with Try again, and nothing counts as restored; on the first run's paywall, the first run goes on. The first time someone without a plan leaves the import offer, imported or not, one screen asks "Did you already have Pro?", with Restore purchases and "I didn't have Pro"; an import asks for reminders before it.
- Surfaces: ios
- Check: phone: Restore with the local adapter holding a purchase → Today opens; with none → the message, no `purchases_restored`, and on the first run's paywall no `onboarding_completed`; a restore the store fails while the server sees no subscription → "Capshug couldn't restore your purchases. Try again." with Try again under it.

### SUB-7 Check the subscription again

- Does: Asks the server again, for someone who paid on their other device or while the server was failing. Restore purchases does it when the store holds nothing or fails. The paywall has no button of its own until something goes wrong: then a message and a compact Try again show under it. While the server is asked, a loading state covers the plans.
- Surfaces: ios
- Check: phone: the server hears of a subscription while the paywall is open → Restore purchases → Today opens, with no `purchases_restored`. A purchase the server can't see yet → the message and Try again → Today opens once it can. On the first run's paywall, with the medicines still reloading as Today opens, Restore purchases still sends `subscription_checked` and `onboarding_completed` and forgets the first run. The normal paywall shows no message and no Try again.

### SUB-8 The server owns "subscribed"

- Does: The server asks RevenueCat with the account ID, remembers an active answer until the period ends and an inactive one for a minute, and answers `503 subscription_check_failed` when RevenueCat is down, never the paywall. Reminders keep going during an outage.
- Surfaces: server
- Check: server: a RevenueCat stub returning 500 → 503 with the check-failed code, and the reminder job still sends due reminders.

### SUB-9 Manage or cancel the subscription

- Does: Settings opens the store's subscription page and shows the renewal or trial end date.
- Surfaces: ios
- Check: phone: Settings shows the plan and date from the local adapter; Manage opens the store page.

### SUB-11 Purchases follow the account

- Does: The RevenueCat app user ID is the account ID, so a purchase on any surface unlocks all of them.
- Surfaces: ios, server
- Check: buy with the local adapter on one simulator → sign in on another → Today opens without the paywall.

### SUB-12 When the subscription ends

- Does: Outside the import and Pro exceptions in SUB-1 and SUB-5, a lapsed subscriber keeps reading Today, Medicines, History and Reports. Taking, adding, editing, pausing and deleting medicines open the paywall; deleting the account stays free. Dose reminders keep coming for 30 days after the plan's last known end (30 days after sign-up for an account that never had a plan), without Take or Snooze, each with the date they stop, and Today names the same date. Low-stock and course-end pushes get no such 30 days: they stop as soon as the plan isn't active, and an account that never had a plan gets none. After that nothing is sent and nothing is deleted; subscribing again resumes reminders. A reminder that came while the plan was active and is acted on after it ended saves nothing, and a notification says the dose wasn't recorded (or the reminder wasn't snoozed) because it needs a subscription. Apple's billing grace period is on and still counts as active.
- Surfaces: ios, server
- Check: server: an expired entitlement → reads succeed, changes return 402, dose reminders carry "Reminders stop on <date>." with no actions until 30 days after the stored end, then none are sent, and resubscribing brings back the actions; a never-paid account stops 30 days after it was created; low-stock and course-end pushes stop at once while dose reminders go on; a store check that finds the plan inactive keeps the last known end. A plan RevenueCat still lists after its end date (Apple's billing grace period) keeps access, and the server asks RevenueCat again within the hour (`packages/subscriptions/src/server/domain.spec.ts`).
  - phone: Mark as taken or Snooze on an older reminder after the plan ended leaves the dose as it was and shows the "Dose not recorded" or "Reminder not snoozed" notification, in both languages (`apps/capshug/mobile/src/features/reminders/reminders.spec.tsx`).

### SUB-13 A reminder before the free week ends

- Does: Two days before the free week ends, one email in the account's language says the day it ends and that the plan starts then (the account's local date, no clock time), and that the subscription is managed in Settings on the iPhone or iPad. It never asks anyone to cancel. A cancelled, converted or ended trial gets nothing, and nobody gets it twice.
- Surfaces: server
- Check: server: the shared trial-reminder suite against local D1 with the minute schedule → one email in English or Portuguese for a renewing trial ending within two days, none for cancelled, converted, ended or trial-less subscriptions, none twice across repeated or overlapping runs, and a failed send or RevenueCat outage retried on the next run.
  - Integration: a sandbox trial on the iPhone → the email arrives two days before it ends, including at a Hide My Email address.

## Adding a medicine (AI-first)

### ADD-1 Add from a photo of the box or prescription

- Does: Take or pick a photo, and the AI fills in the name, strength, form, amount, times and, when the box says so ("30 comprimidos"), how many come in a full box, for the user to confirm. Before the photo, the screen shows how to frame the box. While the AI reads, it shows the photo, a progress bar and what it is looking for.
- Surfaces: ios, server
- Check: phone: pick a fixture box photo with the local AI adapter → the review screen shows the fixture's fields, with a box of 30 and 30 now → Confirm → the medicine is on Medicines with a box of 30.
  - server: POST the photo → a draft that passes the contract; a box read as 30 → `boxSize: 30`.

### ADD-2 Add in a chat

- Does: Type "Losartana 50 mg, 1 comprimido às 8h e às 20h" and get a filled-in medicine to confirm on a card. The AI only reads: every sentence in the chat is the app's own. The app asks for each thing it didn't get, one at a time (the days of a weekly medicine, the times, the amount), with answers to tap, then how many are left, which can be left uncounted. Taps and typed numbers are answered on the phone. Any other message goes to the AI with the medicines so far, and changes them, adds to them or removes one. While the AI reads, the chat shows a progress bar. After Confirm the chat stays open for another medicine. The conversation is kept only while the screen is open.
- Surfaces: ios, server
- Check: phone: type the fixture sentence → it asks only how many are left → the card shows Losartana, 50 mg, 1 tablet at 08:00 and 20:00 → Confirm → Added. A medicine with no times or amount → it asks for both, and the answers send nothing. "na verdade é às 9h" → the same card at 09:00.
  - server: POST the sentence → the expected draft; POST a correction with the medicine so far → that medicine changed.

### ADD-3 Add by speaking

- Does: Speak the same kind of sentence. The phone turns it into text in the message field, to check before sending, and ADD-2 takes over.
- Surfaces: ios
- Check: phone: the local speech adapter returns the fixture transcript → the same card as ADD-2.
  - Integration: dictate the sentence in Portuguese on a device.

### ADD-4 Several medicines at once

- Does: A prescription photo or a message that names several medicines gives one draft per medicine. After a photo the user confirms them one by one or all together. A complete one is closed and says its strength, amount, days, times, breaks and last day, as the chat's cards do. The chat shows a card for each, with Edit and a way to remove it, and one button confirms the rest; it doesn't ask how many are left.
- Surfaces: ios, server
- Check: phone: a three-medicine prescription fixture → three drafts → Confirm all → three medicines with their times. In the chat, a message with three → three cards → remove one → Confirm both → two medicines.

### ADD-5 The AI only suggests; the user saves

- Does: Every field the AI filled is editable. What it couldn't read stays empty instead of guessed: after a photo pressing Confirm marks it, and in the chat the app asks for it. A time counts only when the hour was said, so "in the morning" is asked. Nothing is saved until it is filled in and confirmed. The AI gives no medical advice: a question about health in the chat always gets the same words, to ask a doctor or pharmacist and to seek care when feeling unwell, and that the chat adds medicines.
- Surfaces: ios, server
- Check: phone: a fixture with no times → the time field says "Add a time" with no error → Confirm → the time is marked as missing and nothing is saved → set it → the mark goes away; leave the screen → no medicine is created. In the chat, "Can I take ibuprofen with it?" → the fixed words, and the card stays as it was.

### ADD-6 Monthly AI limit per account

- Does: Each account gets 100 AI medicine readings a month: each photo and each chat message the AI reads counts as one, and answers by tap don't count. After the limit, the manual form still works, a medicine already read can still be edited and confirmed, and a message says when the limit resets.
- Surfaces: ios, server
- Check: server: set the local limit to 2 → the third request answers 429 with `error: "ai_limit_reached"` and the reset date in `resetsAt`.
  - phone: the message shows, and Enter by hand opens the form.

### ADD-7 Manual form

- Does: Name, form, strength, notes, color, stock, schedules, alert type and treatment end in one form. One block holds all of a day's times, and the end date sits in the form.
- Surfaces: ios, server
- Check: phone: fill the form with three daily times and a 7-day course → Save → Today shows three times, and the pack shows the end date.
  - phone: type a name, then swipe down, press Close or go back → Discard changes?; Keep editing keeps it, Discard leaves. An empty form and Add don't ask. The chat asks with a message or a medicine in it that isn't added, and the screen after a photo asks until its medicines are: `mobile/src/features/medicine-form/leaving.spec.tsx`.

### ADD-8 Forms and units

- Does: Capsule, pill, liquid (mL), injection, inhaler (puffs), patch, suppository, drops, spray, cream and powder (g). The unit follows the form, except an injection, which counts injections by default or units (UI in Portuguese) for insulin. A dose shows up to three decimals, as many as it is saved with, in the app, the reminder and the doctor's PDF. Stock shows two.
- Surfaces: ios, server
- Check: server: POST each form with each unit it allows → stored with that unit; a unit the form doesn't allow → 400.
  - phone: choose Liquid → the dose field says mL.
  - phone: choose Injection, then Units → the dose and stock fields say units, and Today, the pack, Refill and Correct stock read in units.

### ADD-9 Color

- Does: A color for each medicine. There is no custom icon; the color and the form are enough.
- Surfaces: ios
- Check: phone: choose a color → the pack and Today rows use it.

### ADD-10 Editing keeps past records

- Does: Changing a time, a frequency or an amount closes the old schedule and starts a new one, so past doses and reports stay as they were.
- Does: After a change, today looks as if the new schedule had been in force all day. Each dose not yet taken or skipped takes its new time: late or missed if that time has passed, reminded at it if it is ahead. Taken and skipped doses stay as they are.
- Surfaces: ios, server
- Check: server: create a medicine, take a dose, move 08:00 to 09:00 → the past dose still says 08:00 and tomorrow's says 09:00.
- Check: phone: after 18:30, move an untaken 18:30 dose to 12:30 → Today shows it late at 12:30; move it to 22:00 → it waits for 22:00.
- Check: phone: change a field, then swipe down, press Close or go back → Discard changes?; Save and an unchanged medicine don't ask: `mobile/src/features/medicine-form/leaving.spec.tsx`.

### ADD-11 Delete a medicine

- Does: Deletes the medicine and its records for good, after a confirmation.
- Surfaces: ios, server
- Check: phone: Delete → confirm → it is gone from Medicines, Today and History; server: its doses are gone.

### ADD-12 Active ingredient and catalog match

- Does: The AI or the user links the medicine to a known product and its active ingredient, which the medicine page uses. The device region selects Anvisa in Brazil and RxTerms in the US for both drafts and suggestions. Choosing a suggestion fills the name and links its ingredient and catalog code. Elsewhere the field accepts free text without a search.
- Surfaces: ios, server
- Check: server: a draft for "Losartana Potássica 50 mg" → `active_ingredient: "losartana"` and the fixture catalog code.
  - server: `GET /api/catalog/medicines?name=lo` → one suggestion per name, written as on a box, from an index range; one letter → none, without a query.
  - server: the same search works before signing in, so the first run can use it; each connection gets 120 searches a minute, then `too_many_searches` (429), which the app shows as no suggestions while the name can still be typed (`medicine-info.spec.ts`, `catalog-medicines.spec.ts`).
  - phone: in the US, type "Tyle" and pick Tylenol (Oral Pill) → acetaminophen with a prefixed RxTerms code and no leaflet. In Canada, Australia and New Zealand the name saves as typed without a catalog request.
  - phone: in Brazil, type "Losa" in Enter by hand → tap Losartana Potássica → saved with its ingredient and catalog code; a name Anvisa doesn't know saves as typed.
  - phone: describe "Losartana Potássica 50 mg" in the chat → Confirm → its medicine page links to the leaflet; renaming the draft before Confirm saves it without the match.

## Medicines and the blister pack

### MED-1 Medicines tab as blister packs

- Does: Each medicine is a blister pack the size of its box, and each dose taken pops a bubble, so you see what's left. Packs are rows of 10 with a gap after the fifth, so a pack is wide and short. With more than one box, the pack is the open box with "+1 box" beside it. Medicines added before the box size was asked keep the pack they showed. Under the pack, the amount left is written out with its unit, so nobody has to count bubbles: "24 of 30 pills left", "95 of 100 mL left", or the whole stock ("75 pills left") when there are more boxes or no box size.
- Surfaces: ios, server
- Check: phone: a medicine with 10 in stock → 1 row of 5 and 5 full bubbles; Take on Today → 9 full and 1 popped. 7 → 1 row of 5 and 2; 15 → 1 row of 5 and 5 and 1 of 5; 21 → 2 rows of 5 and 5 and 1 bubble; 30 → 3 rows of 5 and 5; 14 from a box of 30 → 30 bubbles with 16 popped; 44 with boxes of 30 → the open box of 14 of 30 with "+1 box" ("+1 caixa" in Portuguese). Under each pack: "24 of 30 pills left" ("24 de 30 comprimidos"), and "44 pills left" with the extra box.
  - server: the box size migration stores the pack each medicine showed as its box size, imported ones included (`server/src/features/medicines/box-size-migration.spec.ts`).

### MED-2 Running low turns the stock text amber, with Refill

- Does: With fewer days of stock left than the medicine's warning limit, the stock text turns amber and the pack shows a Refill button. The limit is 7 days for a new medicine; an imported medicine keeps the one it had in the old app.
- Surfaces: ios
- Check: phone: one daily dose and 5 in stock → amber stock text with Refill → Refill 30 → normal color.

### MED-3 The course end on the pack

- Does: A medicine with an end date shows "Ends 12 Dec" and the days left.
- Surfaces: ios
- Check: phone: a 7-day course started today → "Ends" shows the seventh day.

### MED-4 Packs for liquids, creams and large bottles

- Does: Counted forms with up to 60 doses get bubbles. Medicines measured in mL, g or puffs, and larger counts, get a level instead.
- Surfaces: ios
- Check: phone: a 100 mL syrup taking 5 mL → a level at 95% after one dose; a box of 60 pills → bubbles, a box of 61 → a level.

### MED-5 Order of the list

- Does: Sorted by next dose. As-needed, paused and finished medicines go last, alphabetically.
- Surfaces: ios
- Check: phone: create one 08:00, one 07:00, one as-needed and one paused → the order is 07:00, 08:00, as-needed, paused.

### MED-6 Quick actions on a pack

- Does: A long press offers Edit, Refill, Correct stock, Treatment limit, Pause or Resume, Archive and Delete; a swipe offers Pause or Resume, Archive and Delete.
- Surfaces: ios
- Check: phone: long-press a pack → all seven actions → Archive moves it out of the list.

## Schedules

### SCH-1 Fixed times every day

- Does: One or more times a day, every day.
- Surfaces: ios, server
- Check: server: 08:00 daily → doses materialized at 08:00 for the next 3 days.

### SCH-2 Several times in one schedule

- Does: "3 times a day at 08:00, 14:00 and 20:00" is one schedule with one start date.
- Surfaces: ios, server
- Check: phone: add three times in one block → Today shows three rows.

### SCH-3 A different amount at each time

- Does: For example, 1 pill in the morning and 2 at night.
- Surfaces: ios, server
- Check: server: 08:00 ×1 and 20:00 ×2 → doses with amounts 1 and 2; taking both subtracts 3 from stock.

### SCH-4 Every N hours

- Does: A dose every N hours, for any N, from a start time.
- Surfaces: ios, server
- Check: server: every 8 hours from 06:00 → 06:00, 14:00, 22:00.

### SCH-5 Every N days

- Does: A dose every N days, for any N, for example every 10 days.
- Surfaces: ios, server
- Check: server: every 10 days from 1 Dec → 11 Dec and 21 Dec.

### SCH-6 Every N weeks

- Does: Every N weeks on the start date's weekday, for example every other Monday.
- Surfaces: ios, server
- Check: server: every 2 weeks from a Monday → every other Monday.

### SCH-7 Every N months and every year

- Does: Every N months on the start date's day, or once a year. A day the month doesn't have becomes its last day.
- Surfaces: ios, server
- Check: server: monthly from 31 Jan → the last day of February, then 31 Mar.

### SCH-8 Days of the week

- Does: For example, Monday, Wednesday and Friday at 09:00.
- Surfaces: ios, server
- Check: server: Mon/Wed/Fri 09:00 → no dose on Tuesday
  - phone: the picker saves three days.

### SCH-9 Cycles

- Does: For example, 21 days on and 7 off, repeating.
- Surfaces: ios, server
- Check: server: 21/7 from 1 Dec → doses through 21 Dec, none from 22 to 28 Dec, then they start again on 29 Dec.

### SCH-10 After the last dose

- Does: The next dose is counted from when the last one was taken.
- Surfaces: ios, server
- Check: server: every 6 hours after the last dose; take at 09:10 → the next dose is due at 15:10.

### SCH-11 As needed

- Does: No reminders. A Take button asks how much.
- Surfaces: ios, server
- Check: phone: Take on an as-needed medicine → enter 2 → History shows 2, and stock drops by 2.

### SCH-12 Several schedules for one medicine

- Does: For example, daily at 08:00, plus Sundays at 20:00.
- Surfaces: ios, server
- Check: server: two schedules → Sunday has both doses.

### SCH-13 Start date and label

- Does: A schedule starts on a chosen day and can carry a label such as "with breakfast".
- Surfaces: ios, server
- Check: phone: start tomorrow with the label "with breakfast" → nothing on Today, and tomorrow's row shows the label.

### SCH-14 Times follow the clock on the wall

- Does: Times are stored as local times plus the person's time zone, so 08:00 stays 08:00 through daylight-saving changes.
- Surfaces: server
- Check: server: 08:00 in America/New_York across the 8 Mar 2026 change → 08:00 local on both sides (13:00Z before, 12:00Z after, not the same UTC time).

### SCH-15 Travel

- Does: The app sends the phone's time zone, and reminders follow local time when it changes. Keeping home time comes after the first release.
- Surfaces: ios, server
- Check: server: change the person's zone from America/Sao_Paulo to Europe/Lisbon → the next 08:00 dose is 08:00 Lisbon.
  - phone: change the emulator's zone → the app reports it.

## Today and taking doses

### TOD-1 Today grouped by time

- Does: Pending doses are grouped by time, not by medicine.
- Surfaces: ios
- Check: phone: four medicines at 08:00 and two at 20:00 → one 08:00 group and one 20:00 group. At 402 points with standard text, check that Skip and Take sit beside short names in Due now and the expanded group in both languages. With narrow space or accessibility text, check that actions wrap and two strengths of the same long name remain readable.

### TOD-2 Due now, with "Took all"

- Does: The Due now card offers Took all for multiple doses only when none needs a timing confirmation. Recheck at the tap so a dose that just became very late still gets an individual choice.
- Surfaces: ios, server
- Check: phone: four doses due at 08:00 → Took all → all four taken; server: four doses `taken`, and stock drops for each.

### TOD-3 Missed doses below it

- Does: Missed doses stay on Today, right under the due-now card, with "Took it" (and the time) or "Skip".
- Surfaces: ios, server
- Check: phone: let a dose pass into missed with the local clock → it shows under due now → "Took it at 08:40" → it moves to taken with 08:40.

### TOD-4 The rest of the day folded

- Does: Each later time is one line, the time with its count at the end ("20:00" and "2 medicines"), that opens to show its doses. With five later doses or fewer, every time starts open; with more, they start closed, except the soonest one when nothing is due now. Tapping a line opens or closes it.
- Surfaces: ios
- Check: phone: four at 08:00 and two at 20:00, before 08:00 → the 08:00 line is open and 20:00 is closed; tap the 20:00 line → it lists the two medicines.

### TOD-5 Take one dose

- Does: Record a single dose from Today.
- Surfaces: ios, server
- Check: phone: Take on one row → the row moves to done, and the pack loses one bubble.

### TOD-6 Confirm a dose taken early

- Does: Taking more than 30 minutes early asks for a confirmation.
- Surfaces: ios
- Check: phone: Take a dose due in 2 hours → the confirmation appears; Cancel → it is still pending.

### TOD-7 Very late: take now or wait for the next dose

- Does: After 90% of the gap to the next dose, Take offers "Take anyway" or "Skip and wait for" with the next dose’s time. A dose whose next one is further away, such as a weekly dose the morning after, is taken straight away.
- Surfaces: ios
- Check: phone: every 8 hours from 6:00 AM, at 1:30 PM → both choices; "Skip and wait for 2:00 PM" → only the 6:00 AM dose is skipped and the 2:00 PM dose stays pending.

### TOD-8 Skip

- Does: Skip always asks for a confirmation. A skipped dose doesn't touch stock.
- Surfaces: ios, server
- Check: phone: Skip → confirm → History shows it skipped, and stock is unchanged.

### TOD-9 Snooze from Today

- Does: Snooze 5 or 15 minutes from the app, as the notification already allows.
- Surfaces: ios, server
- Check: server: snooze 15 → `snoozed_until` and `next_notify_at` are 15 minutes later, and the local push adapter receives it then.

### TOD-10 Dose states

- Does: Pending for up to 30 minutes after the time, then late, then missed once the next dose arrives. A taken dose counts as on time within 30 minutes, otherwise late.
- Surfaces: ios, server
- Check: server: with the local clock at +10, +40 and after the next dose → pending, late, missed.

### TOD-11 The server records missed doses

- Does: A dose that passes its window is saved as missed, so reports and History don't have to guess.
- Surfaces: server
- Check: server: run the cron job past the window → the dose row is `missed`.

### TOD-12 Undo

- Does: After Take, Took all or Skip, an Undo button returns the doses to pending for about 10 seconds, then goes away by itself.
- Surfaces: ios, server
- Check: phone: Took all → Undo → all four pending again, and stock is restored; Take and wait on Today → the Undo bar goes after about 10 seconds.

### TOD-13 A dose taken anywhere shows everywhere

- Does: Taking a dose on the iPad updates the iPhone, the widgets and the reminders.
- Surfaces: ios, server
- Check: server: take with session A → `GET /api/today` with session B shows it taken; the local push adapter records a silent "dose resolved" push to B's device.

### TOD-14 Taking a dose with no stock left

- Does: Take always records the dose. Stock stops at 0 and the pack offers Refill.
- Surfaces: ios, server
- Check: server: stock 0 → take → 200, the dose is taken and stock stays 0.
  - phone: the pack shows Refill.

### TOD-15 The date and the empty state

- Does: Today shows the date above the doses. With no medicines, an Add button. With medicines but nothing left to take today, the empty state names the next scheduled dose, such as "Next dose tomorrow at 08:00", with the day as today, tomorrow, a weekday within the week, or a date. Medicines taken when needed don't count as a next dose.
- Surfaces: ios
- Check: phone: a new account → the empty state with Add; after adding → the date above the doses, with no count of doses left; a medicine that starts tomorrow → "Next dose tomorrow at 08:00" / "Próxima dose amanhã às 08:00".

## Reminders

### REM-1 Reminders sent by the server

- Does: A cron job finds due doses and sends a push to each of the account's devices. The phone schedules no dose notifications of its own.
- Surfaces: ios, server
- Check: server: a dose due now → run the scheduled handler → the local push adapter receives one message per device, and `deliveries` records them.

### REM-2 Register the device for reminders

- Does: The app sends its push token and language. Sign-out removes it, and a token that Apple or Google rejects is turned off.
- Surfaces: ios, server
- Check: server: POST a token → listed; send to a token the local adapter rejects → `disabled_at` is set.

### REM-3 One reminder for doses at the same time

- Does: "It's time to take your medicines" lists every dose due at that minute.
- Surfaces: ios, server
- Check: server: three doses at 08:00 → one push that lists three.

### REM-4 One follow-up "Did you take them?"

- Does: 30 minutes after the reminder, one follow-up covers every dose from that time still not taken, never one per medicine. It is skipped when the next dose is less than 30 minutes away.
- Surfaces: ios, server
- Check: server: three doses at 08:00, one taken → one follow-up at 08:30 naming the other two; all taken → no follow-up.

### REM-5 Actions on the reminder

- Does: "Mark as taken", "Snooze 5 min" and "Snooze 15 min", from the lock screen without opening the app. A snooze replaces the follow-up. If any dose needs Today’s timing review, Mark as taken records none of the group and asks you to open Capshug to check the time.
- Surfaces: ios, server
- Check: phone: a push from the local server → Mark as taken → server: the dose is taken. Snooze 5 → the push comes again 5 minutes later, with no follow-up. Keep an 08:00 notification for a medicine also due at 16:00. At 15:12, Mark as taken leaves the whole group unchanged and shows a notice. Snooze still works.

### REM-6 Clear the reminder on other devices

- Does: Once a dose is taken anywhere, a silent push removes its reminder from the other devices.
- Surfaces: ios, server
- Check: phone: show a reminder, then take the dose through the server API → the notification goes away.
  - Device: the same on a real iPhone.

### REM-7 Choose the alert type per medicine

- Does: Regular (Time Sensitive on iOS), Critical, or Alarm, with a short explanation of each.
- Surfaces: ios, server
- Check: server: the medicine's `alert` sets the push's interruption level (time-sensitive or critical).
  - phone: the picker saves, and each choice's explanation shows under it in English and Portuguese.
  - Device: with a Focus that allows no apps, and Time Sensitive notifications allowed for Capshug, a dose reminder still comes through.

### REM-8 Critical alerts

- Does: The reminder sounds even in silent mode or Focus. Until the user allows critical alerts, it is sent as Time Sensitive. The app ID, which every build shares, has Apple's permission; only the production build declares it (`EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS` in eas.json), so Capshug Preview turns critical alerts off, and the owner tests them through TestFlight.
- Surfaces: ios, server
- Check: server: a Critical medicine with the device's critical permission off → a time-sensitive payload; on → a critical payload.
  - phone: allowing critical alerts registers the device again with them on.
  - Device: on an iPhone with the entitlement, a critical push sounds while muted.

### REM-9 Alarm mode with AlarmKit

- Does: The phone schedules the next three days of alarm-mode doses, the nearest ones when there are too many, as AlarmKit alarms, one per dose time, titled like the reminder push, and tells the server which doses it covers. It rebuilds them each time it opens, after each change, and once alarms are allowed. A silent push cancels an alarm when its dose is taken elsewhere, or when its medicine is paused, archived, deleted, rescheduled or moved off Alarm, by Siri too. A dose no device covers (a phone not opened in three days, or one whose report failed) gets a regular push instead; the follow-up 30 minutes later is a push either way. When the person refuses alarm access or turns it off later, every medicine on Alarm changes to Notification (Time Sensitive), including ones that arrive from an import or another device, and a dialog says so with Open device settings, so the form never shows Alarm for something that can't ring. It's checked when the permission is answered and each time the app opens or returns. After the plan ends, alarms follow the same rule as pushes (#431): 30 more days without Take, then none. Settings → Reminders shows Alarms with Allow alarms until they're asked, then On.
- Surfaces: ios, server
- Check: iOS simulator: an alarm medicine due in 2 minutes → the alarm rings with Mark as taken and Stop. Second run: take it through the server first → the silent push cancels the alarm and nothing rings.
  - server: an alarm dose no device reported → a regular push; pausing, archiving, deleting or rescheduling an Alarm medicine → one silent push to each phone naming the alarms it ended, and none when no alarm ended.
  - phone: the next three days of Alarm doses, taken or paused ones left out, are scheduled and reported as covered; refused or turned-off access moves Alarm medicines to Notification once, explains it in English and Portuguese, and clears the coverage; signing out removes them (`alarms/keep-current.spec.ts`, `alarms/plan.spec.ts`). Settings shows the Alarms row only with an Alarm medicine on a phone that has AlarmKit (`reminders.spec.tsx`).

### REM-10 Take from the alarm

- Does: The alarm's Mark as taken button stops the alarm and records the dose without opening the app unless Today would ask about the time. Then the whole group stays unchanged and the alarm opens Today where iOS permits.
- Surfaces: ios, server
- Check: iOS simulator: let the alarm ring → Mark as taken (in the Dynamic Island; simulator screenshots don't show it, the accessibility tree does) → the alarm stops and the server has the dose taken.
  - Keep a grouped alarm until one dose needs timing review. Mark as taken stops it without recording either dose. Check that Today opens when allowed.
  - phone: the alarm hands Swift its doses in the shape the Take intent reads (`packages/apple/src/mobile/native.spec.ts`).

### REM-12 Low-stock alert

- Does: A daily 10:00 reminder, in the person's time zone, when any medicine has less than 7 days left ("Time to refill X" or "Running low on medication"). Tapping it opens that medicine's page, or Medicines when it names several. It's a normal notification, so a Focus can hold it back.
- Surfaces: ios, server
- Check: server: 5 days of stock → one push at 10:00 local; with two low medicines → one push that names both.

### REM-13 The course is ending

- Does: A reminder the day before a course ends. Tapping it opens the medicine's page. It's a normal notification, so a Focus can hold it back.
- Surfaces: ios, server
- Check: server: a course ending tomorrow → one `course_end` push the day before.

### REM-14 No reminders for paused, archived or finished medicines

- Does: Even old reminders still on screen don't record a dose for them.
- Surfaces: server
- Check: server: pause a medicine, then POST "Mark as taken" from an old reminder → 409 with `code: "medicine_paused"`, and no dose is recorded.

### REM-17 Keep reminders during an upgrade

- Does: Leave the old app’s scheduled reminders in place during sign-in, Not now, failed import and notification denial. Explain that delivery depends on the phone and people should check their schedules. After a successful import from this phone, switch only when this account has a scheduled dose eligible for reminders and the phone has registered successfully. Starting fresh, importing elsewhere or leaving medicines behind requires explicit confirmation before replacing old reminders. Once switched, keep the new alarms and remove them on sign-out. Android has no legacy schedules.
- Surfaces: ios, server
- Check: iOS simulator: install the old app with a dose due in 10 minutes, update and stop before import → the old reminder remains. Retry a failed import and restore denied permission → this phone registers and only the replacement reminds. Reopen → no duplicates. Start fresh → Cancel keeps old reminders, Replace switches them. Sign out → no reminders for the previous account.

## Stock and refills

### STK-1 Stock on each medicine

- Does: Each dose taken subtracts its amount.
- Surfaces: ios, server
- Check: server: stock 30, take 2 doses of 1 → 28.

### STK-2 A stock record instead of one number

- Does: Refills, doses and corrections are saved as movements, and stock is their total, so a deleted or edited dose gives its amount back.
- Surfaces: server
- Check: server: refill 30, take 2, delete one dose → stock 29, which matches the total of the movements.

### STK-3 "Runs out in N days"

- Does: An estimate from the schedule: ran out, today, tomorrow, or in N days.
- Surfaces: ios
- Check: phone: 10 left at 2 a day → "Runs out in 5 days".

### STK-4 Refill

- Does: Quantity added, purchase date, and an optional price. The quantity starts at one box. The price is opt-in and offers the last price paid. A refill leaves the box size as it is. Here and in every other amount, a number that can mean two things, such as "1,000", asks which one before it saves.
- Surfaces: ios, server
- Check: phone: Refill +30 with R$ 24,90 → stock +30; the next refill offers R$ 24,90. A box of 30 with 14 left → Refill offers 30 → Add to stock → 44.
  - server: a box of 30 with 14 left, refill 30 → stock 44, and the box is still 30.

### STK-5 Price with its currency

- Does: Prices save a currency, Brazilian real by default in Brazil.
- Surfaces: ios, server
- Check: server: POST a refill with `price_cents: 2490, currency: "BRL"` → stored; spending reports total per currency.

### STK-6 Correct the stock count

- Does: "I actually have 12" records a correction instead of rewriting the number, and leaves the box size as it is.
- Surfaces: ios, server
- Check: server: stock 15, adjust to 12 → a −3 adjust movement, and stock is 12; a box of 30 corrected to 25 is still a box of 30.

### STK-7 How much the first stock is

- Does: The form asks how many come in a full box and how many are left, which starts at the full box, so a new box needs nothing else typed. Leaving that empty means "not counting", rather than 0, so Take still works. The edit form changes the box size. When counting starts without a box size, the stock it starts with is the box.
- Surfaces: ios, server
- Check: phone: save without stock → Take works, and the pack shows "not counting". A box of 30 → how many are left shows 30; change it to 14 → saved as 14 of a box of 30. Edit → box 28 → saved, the stock unchanged.
  - server: 14 in stock with a box of 30 → stock 14, box 30; 10 with no box → box 10; a refill of 30 on one not counting → stock 30, box 30; an edit changes the box and leaves the stock.

## Pause, archive and treatment end

### LIF-1 Pause

- Does: Pause indefinitely or until a date and hour. A paused medicine gets no reminders and no doses.
- Surfaces: ios, server
- Check: server: pause until tomorrow 08:00 → no doses or pushes before then.

### LIF-2 Automatic and manual resume

- Does: A timed pause ends on its own, and Resume ends any pause.
- Surfaces: ios, server
- Check: server: move the local clock past the pause's end → the cron job resumes it and doses come back.

### LIF-3 Archive

- Does: Archiving stops reminders, keeps the history and takes the medicine out of the list.
- Surfaces: ios, server
- Check: phone: Archive → gone from Medicines and Today, and its doses remain in History.

### LIF-4 Restore from the archive

- Does: Settings → Archived medicines → Restore.
- Surfaces: ios, server
- Check: phone: restore → back in Medicines with its schedules.

### LIF-5 End on a date

- Does: Set in the form, or later. Reminders stop after the date.
- Surfaces: ios, server
- Check: server: end today at 12:00 → no doses after 12:00.

### LIF-6 End at a remaining amount

- Does: Stop when stock reaches a number.
- Surfaces: ios, server
- Check: server: stop at 0 with 2 left → after two doses the medicine is finished and doses stop.

### LIF-7 Finished

- Does: A finished medicine's pack says "Treatment finished", and it moves below the medicines with a next dose (MED-5).
- Surfaces: ios
- Check: phone: a course that just ended → the pack says Treatment finished and sits below the medicines with a next dose.

## History

### HIS-1 Calendar of past days

- Does: Pick a day, or jump back with Today.
- Surfaces: ios
- Check: phone: open yesterday → yesterday's doses; Today → today.

### HIS-2 Edit or delete a dose

- Does: Change the status, date, time or amount, or delete it. Stock follows.
- Surfaces: ios, server
- Check: phone: change 08:00 to 08:45 → reports count it late; delete → stock +1.

### HIS-3 Correct a missed dose

- Does: Mark a missed dose as taken (with the time) or skipped.
- Surfaces: ios, server
- Check: phone: a missed dose → Taken, 09:10 → Save → it shows taken, and stock drops.

### HIS-4 Refills on the day

- Does: Refills appear on their day, where they can be edited or deleted. A refill made smaller or deleted after doses used it lowers the stock no further than 0.
- Surfaces: ios, server
- Check: phone: delete a refill of 30 → stock −30.

### HIS-5 Report for the doctor (PDF)

- Does: A PDF for a chosen period: each medicine with its schedule, the doses taken, late, missed and skipped, and the share taken on time. Shared through the share sheet.
- Surfaces: ios, server
- Check: server: a month with seeded doses → a PDF whose totals match the doses.
  - phone: Share report → the share sheet with the PDF.

## Reports and charts

### REP-1 Period: week, month, 6 months, year

- Does: Every chart covers the chosen period.
- Surfaces: ios, server
- Check: server: GET the report for each period → totals match the seeded doses.

### REP-2 All medicines or one

- Does: Narrow every chart to one medicine.
- Surfaces: ios
- Check: phone: choose Losartana → every chart shows only it.

### REP-3 Outcome chart

- Does: A donut of on time, late, missed and skipped.
- Surfaces: ios
- Check: phone: the seeded week (10 on time, 2 late, 1 missed) → those three slices and numbers.

### REP-4 Doses by medicine

- Does: A bar per medicine with its doses in the period.
- Surfaces: ios
- Check: phone: two medicines → two bars with the seeded counts.

### REP-5 Doses over time

- Does: Doses per day, week or month across the period.
- Surfaces: ios
- Check: phone: the month view → one bar per day.

### REP-6 Spending by medicine and over time

- Does: From refill prices, totaled per currency.
- Surfaces: ios, server
- Check: server: refills of R$ 20 and R$ 30 → a BRL total of 50.

### REP-7 Where reports live

- Does: Progress opens on Your rhythm with achievements. Choose Report to filter charts and the shared PDF by period and medicine. History shows only days. The medicine page shows that medicine's charts (MPG-3). The tabs are Today, Medicines, History and Progress, and each opens Settings from the leading header button.
- Surfaces: ios
- Check: phone: Progress → Your rhythm and achievements without filters → Report → filters, sharing and charts. History has no Progress or Reports view.

## The medicine page

### MPG-1 Medicine page

- Does: Details, stock with Refill, schedules and alert type, treatment end, the current pause, and the last 7 doses, purchases and pauses that ended in Capshug.
- Surfaces: ios
- Check: phone: open a medicine → all six parts with seeded values.

### MPG-2 Learn about the medicine

- Does: Links Anvisa registrations to the official leaflet search. RxTerms entries have no leaflet link. It gives no personal advice. An AI summary that cites the leaflet comes after the first release.
- Surfaces: ios, server
- Check: server: GET the information for the fixture catalog code with the local adapter → the leaflet link.
  - phone: the page shows the link, and it opens the leaflet.

### MPG-3 Charts on the medicine page

- Does: Adherence for the last 30 days, the streak and spending for this medicine.
- Surfaces: ios, server
- Check: phone: the seeded medicine → 30-day adherence matches the server's number.

### MPG-4 Notes

- Does: Free text such as "keep in the fridge", shown on the page.
- Surfaces: ios, server
- Check: phone: save a note → it shows on the page.

## Achievements

### ACH-1 On time, in total

- Does: Badges for 10, 25, 50, 100, 200, 300, 400, 500 and 1000 doses on time.
- Surfaces: ios, server
- Check: server: seed 10 on-time doses → `onTimeTotal10` earned.

### ACH-2 On-time streak

- Does: Badges for 3, 7, 14, 30, 60, 90, 180 and 365 days in a row.
- Surfaces: ios, server
- Check: server: 7 days fully on time → `onTimeStreak7`; a missed day resets the streak.

### ACH-3 Taken, in total

- Does: Badges for 10 to 1000 doses taken.
- Surfaces: ios, server
- Check: server: seed 25 taken doses → `takenTotal25`.

### ACH-4 Awarded on the server

- Does: Badges are earned once, on the server, so every device shows the same ones.
- Surfaces: server
- Check: server: take the tenth dose from two sessions at once → one `onTimeTotal10` row.

### ACH-5 Where badges show

- Does: Under Your rhythm in Progress (REP-7).
- Surfaces: ios
- Check: phone: Progress → the earned badges, with the next one and its progress.

## Your rhythm

What the doses taken say about a person's habits, in numbers and in a few short sentences. It replaces the earlier app's "What I Noticed", which doesn't come back.

### RHY-1 Your rhythm in Reports

- Does: The top of Reports shows the current and the longest on-time streak, the share of doses taken on time, the total doses taken and a calendar of the last 12 weeks with each day shaded by how complete it was: all taken, some, none, or nothing due. The streak is the one achievements count (ACH-2): a day counts only when every dose due that day was taken on time, and one definition serves both. The numbers come from the server, with no AI, and cover every medicine since the first dose.
- Surfaces: ios, server
- Check: server: seed 5 days fully on time, a day with one missed dose, then 3 days fully on time → current streak 3, longest 5, and the current streak equals achievements' `onTimeStreak`; the missed day is "some", a day with every dose missed is "none" and a day with nothing due is "nothing due"; the on-time share and the total taken match the seeded doses (server `rhythm/rhythm.spec.ts`).
  - phone: Reports → the four numbers and the calendar match the server's, in English and Portuguese, light and dark (`reports/screen.spec.tsx`).

### RHY-2 This month against last month

- Does: Each medicine shows its share of doses on time this month and the difference from the same days of last month ("+8%"). The difference is hidden when those days of last month had fewer than 10 doses of that medicine.
- Surfaces: ios, server
- Check: server: on the 20th, 10 doses on time out of 20 from the 1st to the 20th of last month and 18 out of 20 this month → 90% and +40; 9 doses last month → no difference (`rhythm/rhythm.spec.ts`).
  - phone: the seeded medicines → each one's on-time share, with no difference when last month had too few doses (`reports/screen.spec.tsx`); with history behind it, "+7% from last month".

### RHY-3 A profile that opens with milestones

- Does: Doses taken unlock chapters at 50, 200, 500 and 1,000, on the same scale as the doses-taken badges (ACH-3). Each milestone opens a new chapter and sends a push: "50 doses logged. Your rhythm is ready." ("50 doses registradas. Seu ritmo está pronto."). A chapter has 3 to 5 short sentences about habits, such as the best time of day, the hardest day of the week, the longest streak and the medicine missed most, and tapping a sentence opens the days behind it. Earlier chapters stay visible. Before 50, Reports shows the progress ("32 of 50 doses").
- Surfaces: ios, server
- Check: server: the 50th dose taken → one chapter with its facts and one milestone push; the 50th dose taken from two sessions at once → still one chapter and one push; 49 doses → no chapter, and the progress reads 49 of 50 (server `rhythm/chapters.spec.ts`, the facts in `rhythm/chapters.pure.spec.ts`).
  - phone: 32 doses → "32 of 50 doses to your first chapter"; a chapter → its sentences, and tapping one opens its days; the milestone push opens the chapter as Capshug's own link through `+native-intent`, like Spotlight (`rhythm-chapter/screen.spec.tsx`, and `integrations/notifications` for a tap that starts the app).

### RHY-4 How the AI writes

- Does: The server picks the facts (numbers, days, times) and the AI only turns them into sentences, each from one fact, with no health advice, diagnosis or guidance about medicines. The AI writes the sentences on the server. A response with a number that isn't in the facts is refused. Without AI permission the app shows the facts locally. With permission each chapter is written once in each language and stored on the server, so every device in that language shows the same text. Writing doesn't count against the monthly AI limit (ADD-6). When the model fails, the chapter shows its facts as plain lines the screen writes, and writing is tried again the next time it opens.
- Surfaces: ios, server
- Check: server: sentences with a number not in the facts → refused and not stored; valid sentences → stored, and a second write of the same chapter keeps the first; the AI's writing leaves the AI allowance unchanged; the local model failing → the chapter has no sentences and its facts come back (server `rhythm/chapters.spec.ts`).
  - phone: the local model failing → the facts as plain lines, in both languages (`rhythm-chapter/screen.spec.tsx`).

### RHY-5 The month in a summary

- Does: On the 1st at 9:00 in the person's time zone, a push ("Your November in doses" / "Seu novembro em doses") opens a summary of the month: doses on time, the best streak, the difference from the month before, the badges earned and two sentences written as in RHY-4. Push only, no email. A month with fewer than 10 doses due gets none, and nothing is sent once the plan has ended. Settings gets a "Progress notifications" switch that turns off the milestone pushes (RHY-3) and the summary.
- Surfaces: ios, server
- Check: server: the minute schedule on the 1st at 9:00 local → one summary push for last month, and none again on a later run; a run late on the 1st still sends it; 9 doses due last month, an ended plan, or Progress notifications off → none; the month before with 10 doses due gives the difference; the sentences are written once per language (server `rhythm/months.spec.ts`); with the switch off the 50th dose opens the chapter without a push (`rhythm/chapters.spec.ts`).
  - client: the switch keeps its value apart from low-stock alerts (client `reminders/adapters/testing.ts`).
  - phone: the summary push opens the summary through `+native-intent` with the seeded numbers, its badges and its sentences, or the facts as plain lines without consent or when the model fails, in English and Portuguese, light and dark (`rhythm-month/screen.spec.tsx`, the push in `rhythm-chapter/screen.spec.tsx`); Settings → Progress notifications switches off and stays off after reopening (`reminders/reminders.spec.tsx`).

## Widgets, Siri, Shortcuts and Spotlight

### SYS-1 Next medicine widget

- Does: Small, medium, large and extra large, plus the Lock Screen inline and rectangular sizes. Each dose has a symbol for the medicine's form, coral once it can be taken.
- Surfaces: ios
- Check: iOS simulator: add each size on the simulator → it shows the next dose from the seeded account.

### SYS-2 Widget for one chosen medicine

- Does: Small, medium, inline and rectangular.
- Surfaces: ios
- Check: iOS simulator: choose Losartana in the widget's settings → it shows Losartana's next dose and stock.

### SYS-3 Take from the widget

- Does: The widget shows Take only when Today would record the dose without a timing warning. The dose stays visible outside that window. Tapping a stale button checks the time again before recording.
- Surfaces: ios, server
- Check: iOS simulator: schedule 08:00 and 16:00 → both widgets show the 08:00 dose without Take before 07:30 and with Take at 07:30. Leave it pending until 15:12 → Take disappears and a stale tap records nothing. Take within the window → the server records the dose and the widget moves on.

### SYS-4 Siri: log a dose

- Does: "I took my Losartana in Capshug". Siri directs the person to check the time in Capshug when Today would ask about timing. It asks for the amount on as-needed medicines.
- Surfaces: ios, server
- Check: iOS simulator: run the shortcut from the Shortcuts app → server: the dose is taken. Repeat with an early or very late dose → Siri explains in both languages that nothing was recorded and the dose stays pending.

### SYS-5 Siri: refill

- Does: Quantity, price and date.
- Surfaces: ios, server
- Check: iOS simulator: run Refill with 30 → stock +30.

### SYS-6 Siri: what's running low

- Does: Says which medicines are running low.
- Surfaces: ios, server
- Check: iOS simulator: with one low medicine → the reply names it.

### SYS-7 Siri: pause and resume

- Does: "Pause Losartana in Capshug" and "Resume Losartana in Capshug".
- Surfaces: ios, server
- Check: iOS simulator: Pause Losartana → server: paused; Resume → active.

### SYS-8 Spotlight

- Does: Medicines appear in Spotlight search and open their page.
- Surfaces: ios
- Check: iOS simulator: search "Losartana" in Spotlight → the result opens the medicine page.

## Settings

### SET-1 Subscription status

- Does: The plan and its renewal or trial end date.
- Surfaces: ios
- Check: phone: during the trial → the yearly plan and the trial end date; subscribed → the plan and renewal date.

### SET-2 Permission status

- Does: Settings → Reminders says whether notifications are on, with a button to ask or to open the device settings. Once a medicine is Critical, on a build with critical alerts, it says the same for critical alerts.
- Surfaces: ios
- Check: phone: with notifications denied → Reminders reads Off, and Open device settings opens the device settings. With critical alerts refused → Critical alerts reads Off, with Open device settings.

### SET-3 Low-stock alert switch

- Does: Turns REM-12 on or off.
- Surfaces: ios, server
- Check: server: switch off → no low-stock push at 10:00.

### SET-4 Archived medicines

- Does: The list of archived medicines, each with Restore.
- Surfaces: ios
- Check: phone: Settings → Archived medicines (with the count) → the archived list.

### SET-5 Support, rating and sharing

- Does: Settings → Help: Contact support, Rate Capshug, Share Capshug and Device settings, each opening its target.
- Surfaces: ios
- Check: phone: each row opens its target (mail, store page, share sheet, system settings).

### SET-6 Privacy policy and terms

- Does: A short policy that says what is kept, how AI is used and which companies help run Capshug, each linked to its own privacy page. The phone shows the same policy and terms as the website. Before an account's first AI use on a device, Capshug asks to allow AI features: it says the photo or the messages, with the details of the medicine being filled in, go to a third-party AI service, as do medicine names and dose statistics for rhythm chapters and monthly summaries, and links to the policy; Not now sends nothing, Allow goes ahead and isn't asked again. Each account answers for itself, so the next person to sign in on the phone is asked before their medicine names go anywhere. AI features in Settings → Preferences turns AI off, so Add medicine opens straight on the form, and turning it back on asks again. Capshug discards photos after reading them. Analytics never carry medicine names.
- Surfaces: ios
- Check: phone: open both pages in English and Portuguese → they mention what is kept, the AI service and analytics, and each company's name opens its privacy page. With nothing allowed, sending the first chat message → the question; Not now → no AI request and the text stays; Allow → the message is read and the next one doesn't ask. AI features off → `+` opens the form; on again → the three ways return and the next AI add asks.

### SET-7 Account

- Does: The top of Settings shows the name and email and opens Sign-in and security: Your name, ways to sign in, two-step sign-in, Devices and Delete account. Sign out sits at the bottom of Settings.
- Surfaces: ios
- Check: phone: Settings → the name, the email and Sign out; the name row → Sign-in and security, with Delete account at the bottom.

### SET-8 Language

- Does: English and Brazilian Portuguese, following the device. Reminder text uses the device's language.
- Surfaces: ios, server
- Check: phone: switch the emulator to pt-BR → the app and a test reminder are in Portuguese.

## Onboarding and permissions

### ONB-1 New onboarding

- Does: Someone signed out opens on the first run (account step approved by the owner on 2026-12-07), with the product working above each title: the promise with Get started and an "I already have an account" button under Get started, over a Today that fills itself; who the medicines are for, me or someone I look after, whose name is asked for there and used in the next questions and the reminder shown; the medicine's name, with suggestions for the device region as it's typed, and its form under it, which sets the dose unit, the stock wording and the verb on the later steps (Take, Use, Apply, Inject); how often (every day, some weekdays, every few hours, only when needed); the times and amount, or the first dose and hours between doses, left out for only when needed; how many are left, which can be left empty, with a heads-up before it runs out promised only for a medicine on a schedule; Take, their own medicine as a Today card, held until they tap Take once; what gets in the way (several, each answered back with what Capshug does for this medicine: a heads-up before it runs out only when it repeats and is counted, "count what's left" when nothing is, and no reminder or set times for only when needed; the reveal repeats the same words); how they found Capshug; their routine shown back with its reminder, its stock when counted (the count alone for only when needed), and replies to their answers; then "Create your account to save your medicines": Apple, then Google, then email, opening on creating an account. A new email account goes on to Check your email, a step of the first run's bar whose Back uses a different email; Apple and Google go straight on to the plans, the bar's last step. Then the paywall, bought signed in. The medicine uses the same form rules as Add medicine. Suggestions come from the catalog search that works before signing in (ADD-12). The step, the answers, the sign-in method and the medicine stay on the device and never reach the server before the purchase, apart from the name search. Each step sends its funnel event to PostHog, never the email or anything about the medicine; the only answer it carries is how the person found Capshug, as one of the codes of the shared `foundUsQuestion`: the event schema in `@quintal/onboarding` accepts an answer only from `found_us` and only with those codes, and a flow can't change that question; the account step reports `onboarding_account_completed` with the method as a code once the account exists, before its email is confirmed, and Check your email reports `onboarding_step_viewed` with kind `confirm`. A device that quit at the account step reopens there; one that reached the paywall reopens on it; one with no medicine kept goes back to who it's for, then the medicine. Signing in through the welcome's I already have an account skips the questions: subscribed → Today, unsubscribed → the paywall. Signing out forgets the device's answers and medicine and returns to the welcome, except for an account that was never confirmed: Back ("Use a different email") on Check your email returns to the account step with them kept, so a mistyped email costs nothing. An unconfirmed account whose first run reached the account step reopens on Check your email inside the first run. It asks for no permissions; each is asked when it's needed (ONB-4, ONB-5, ONB-7).
- Surfaces: ios
- Check: phone: `onboarding/screen.spec.tsx`: walk the welcome to the account step with every day, a stock and Take, create an account with email and buy → the events arrive in order, only `found_us` carries its answer, as a code, none carries another answer, the medicine or the email, the purchase belongs to the new account and the medicine is kept on the device. Some weekdays keeps the days, every few hours keeps the hours, only when needed leaves out the times and the reveal says so; signed in or out, catalog suggestions fill the name and its ingredient; the form picked under the name sets the dose unit, the stock wording and the verb (drops say Use and Used); only when needed with a count shows the count alone and promises no heads-up, and its answers to what gets in the way promise no reminder, set times or heads-up; running out is answered for each of on a schedule or when needed, counted or not, with the same words on its step and on the reveal. Quit at the account step → reopens there; signed in at the paywall → the paywall; no medicine kept → who it's for, then the medicine; the welcome's I already have an account → sign-in. `packages/phone` `entry.spec.ts`: signed out → the welcome; a new account whose device reached the account step → the first run, else the paywall. Signing out over the first run's paywall → the welcome; Use a different email on Check your email → the account step, answers and medicine kept. In English and Portuguese, the found-us question sends its code and nothing else.
  - verify-mobile --app capshug: walk the welcome to the paywall with each way of repeating, in both languages, light and dark. Apple and Google can't finish on the emulator; the local adapter covers them.

### ONB-3 Start with the first medicine

- Does: The medicine set up in the first run is made right after the first plan is bought. It shows on Medicines, and on Today from its next dose time. Its reminders are asked for, and `medicine_added` is reported without its name. With no medicine kept, Today opens Add medicine once. For someone else, that person is added first, or matched by name when the account already has them. An account where that person already has a medicine with the same name (ignoring case and spaces), and hasn't archived it, keeps just that one, so walking the first run again on a new phone adds no duplicate. A medicine that can never be made is forgotten; one already made is not made twice; without a connection it stays on the device for the next try.
- Surfaces: ios
- Check: phone: `paywall/first-medicine.spec.tsx`: buy with a medicine kept → Today with it, never Add medicine; buy with none → Today, then Add medicine once. `@capshug/client` `first-medicine.spec.ts`: made once, not again when the account has one by that name, made beside an archived one by that name, forgotten on a code that can never succeed, made for the person named and that person added once, kept on a network failure, starting today.

### ONB-4 Ask for notifications when they're needed

- Does: Asked when the first scheduled medicine is saved, or on Continue after an import brings in one, not during onboarding.
- Surfaces: ios
- Check: phone: save the first scheduled medicine → the system prompt; on a phone that never answered it, import the old app's scheduled medicines from Settings and press Continue → the system prompt.

### ONB-5 Ask for critical alerts and alarms when they're chosen

- Does: Asked when a Critical or Alarm medicine is saved, or from Settings.
- Surfaces: ios
- Check: iOS simulator: save an Alarm medicine → the AlarmKit prompt.
  - phone: saving an Alarm medicine asks once to ring alarms, then for notifications; refusing puts it on Notification and says so (REM-9); on a build with critical alerts, save a Critical medicine → asked for critical alerts along with notifications; a Notification medicine asks only for notifications.

### ONB-6 Explain blocked reminders

- Does: If reminders are off after saving, a notice says why and opens system settings. On a phone that was never asked, such as a new one signed in to an account with medicines, the notice on Today turns them on. An account with no active medicine on a schedule sees neither.
- Surfaces: ios
- Check: phone: deny notifications, save a medicine → the notice with Open Settings; sign in on a phone that was never asked, with a medicine on a schedule → the notice with Turn on notifications, which asks and goes away; with no medicines, or only as-needed or archived ones → no notice.

### ONB-7 Camera and microphone asked on first use

- Does: The app asks for the camera or microphone the first time Photo or Speak is used. The tap that allows the microphone only asks, and the next one listens.
- Surfaces: ios
- Check: phone: tap Photo the first time → the camera prompt; deny → choose from the gallery still works.

### ONB-9 Ask for a store review

- Does: After 10 recorded actions, at least 7 days after the first one, and at most once every 180 days.
- Surfaces: ios
- Check: phone: with the local review adapter, record 10 doses over 7 days of the local clock → one request; 10 more the next day → none.

## Importing old data

### IMP-1 The update leaves the old data alone

- Does: Capshug never deletes or moves the old database files, so the import can run again if it fails. People whose 4.x medicines are still on the device, never moved by 5.x, bring their 5.x medicines in now and are asked to check their schedules and add any missing medicines; with no 5.x medicines yet, or no 5.x database because they updated from 4.x without opening 5.x, they're told their medicines are safe on this device, on the first run and in Settings. The 4.x medicines need the App Group import with its own import and receipt, since the account's one import holds the 5.x medicines.
- Surfaces: ios
- Check: iOS simulator: install a build of the old app, add a medicine, install Capshug over it → the old database file is still in the app's folder.

### IMP-2 Import 5.x data from the phone

- Does: Reads the old app's SQLite database on the phone and uploads medicines, schedules, doses, refills and badges to the account. A medicine paused in the old app arrives paused from the day of the import; pauses that had already ended stay behind. A weekly plan keeps its start's weekday, named in the schedule. Data that lived only in iCloud isn't imported. The first run offers it, and Settings → Preferences keeps offering it for 30 days after the phone first opens this version. After the import, Settings says the medicines were brought in, for 30 days. Badges and Your rhythm chapters the imported doses already passed unlock at once, without a notification (owner, 12 Dec 2026). The old app never saved missed doses, so on-time shares, streaks, the calendar, the charts and the doctor's PDF count only from the local day of the import (owner, 19 Dec 2026). Imported doses stay in History, in the total of doses taken, and in the badges and chapters they earned. While a period starts before the import, Reports, Your rhythm, the medicine page and the PDF say from which day the doses count.
- Surfaces: ios, server
- Check: iOS simulator: the IMP-1 install → Import → the server has the seeded medicine and its doses, and Reports shows the chapters and badges its doses passed. Server: an import of 120 taken doses opens the 50 chapter and the badges up to 100 taken, and sends no push; after an import of 30 days with only taken doses and then three missed ones, Reports, Your rhythm and the PDF all read 0% and a streak of 0, with the total of doses taken and the earned badges kept (server `imports/imports.spec.ts`).
  - phone: the same import → the sentence with the day in Reports and Your rhythm, in English and Portuguese (`reports/screen.spec.tsx`).

## Caregiving and people

### PPL-1 One person per account from the first medicine

- Does: When the first medicine is saved, Capshug creates one person for the account holder using the phone’s time zone. Later medicines use that same person.
- Surfaces: server
- Check: server: sign up → save a medicine → one person with `is_self: true` and the phone’s time zone. Save another medicine from a different time zone → still one person with the original time zone.

### PPL-2 Several people in one account

- Does: One account keeps medicines for up to five people, the account holder included (owner, 22 Dec 2026). Each has a name, their own time zone, doses, stock, history, streak and doctor's PDF, which carries their name. A medicine can move to another person with its doses, stock and refills. Only the account holder's times follow the phone when it travels. A treatment keeps its last day when its person or the phone changes time zone. Badges, Your rhythm chapters and the monthly summary count only the account holder's doses. One subscription covers everyone, and an old user's two free medicines are counted across the account. Deleting a person deletes their medicines and history. Every phone signed in gets one reminder and one alarm per person, starting with the name: "Mãe: hora de tomar Losartana". When two people have an alarm at the same minute they share one, because iOS shows only one: "Hora dos remédios: Eu e Mãe", with only Stop. Tapping a dose reminder opens Today on everyone. Marking or snoozing from it touches only that person's doses, and another person's near dose never drops a follow-up. Low-stock and course-end reminders are per person too, under the account holder's switch. The widgets show who a dose is for, and Siri lists "Losartana (Mãe)". Settings → People adds, renames and deletes people and picks each one's time zone. Today opens on everyone, with one Due now card per person whose Snooze and Took all act only on that person's doses, and the name beside each later time. Tapping a name shows only that person, and a dot marks the others who have a dose now. Medicines, History and Progress show one person at a time: the last one picked, or at first the first person with medicines, starting with the account holder. Adding a medicine by photo, chat or form asks who it's for, and so does the first run. The privacy policy says what is kept about them, and the site says it in a question. With one person, nothing changes.
- Surfaces: ios, server
- Check: server: a holder and a second person with a medicine each at 08:00 → Today, History, reports, Your rhythm and the PDF show one person's doses when asked for them and both when not; taking one leaves the other's dose and stock alone; another account gets 404 for that person (`people/people.spec.ts`, `imports/imports.spec.ts`, and `people/adapters/testing.ts` in the client, against memory and the server).
- Check: server and phone: the holder and a second person each with Losartana at 08:00 → two reminders, one per person, each with only that person's dose; with both on Alarm → one alarm naming both, without Mark as taken (`alarms/plan.spec.ts`); the 08:30 follow-up names only who is still due (`reminders/reminders.spec.ts`, `widgets/widgets.spec.ts`, `alarms/plan.spec.ts`, `alarms/keep-current.spec.ts`). iPhone: the Next medicine and Medicine widgets show "Mãe", and Siri tells the two apart.
- Check: phone: the holder and Mãe each with Losartana at 08:00 → two Due now cards, and Took all on Mãe's leaves the holder's doses and stock alone → tap Mãe → only her doses → Medicines, History and Progress open on her (`people/tabs.spec.tsx`). Add a person, add a medicine for them by form and by chat, move a medicine, rename and delete the person (`people/screen.spec.tsx`). With one person, no names, chips or question show.
- Check: phone: five people with long names → the name chosen stays on the screen in every tab. Someone with no doses yet → Your rhythm says so.

## Platform

### PLT-1 iPhone app as an update

- Does: Same App Store listing and bundle ID as the old app, iOS 27 or later. People still on iOS 26 keep the old app's last version, which the App Store offers them.
- Surfaces: ios
- Check: the release build's bundle ID equals the live app's, and the build refuses a lower deployment target.

### PLT-2 iPad layout

- Does: A sidebar in place of the tab bar.
- Surfaces: ios
- Check: iOS simulator: iPad simulator → the sidebar with Today, Medicines, History and Reports; iPhone keeps the tab bar, in landscape too. Android tablet (verify-mobile): the tab screens and forms keep a readable width, portrait and landscape.

### PLT-6 Server and addresses

- Does: A Cloudflare Worker with Hono, Zod and D1 through Drizzle, at capshug.fabiofiorita.com, with preview.capshug.fabiofiorita.com for Preview.
- Surfaces: server
- Check: server: `GET /api/health` on a local Worker → 200; migrations apply on an empty local D1.

### PLT-7 Shared contracts

- Does: Every request and response is a Zod contract that the app and the server both use.
- Surfaces: ios, server
- Check: server: a malformed request → 400 with a stable code; the client suite passes against the real server.

### PLT-8 Analytics

- Does: PostHog through its own integration, with a local version. Events never carry medicine names.
- Surfaces: ios, server
- Check: phone: add a medicine → the local analytics adapter records `medicine_added` with `created_via`.
- Check: phone: take a dose on time, one late from a reminder and one early → the local analytics adapter records three `dose_taken` events carrying only `timing` (`on_time`, `late`, `on_time`) and `via` (`app`, `notification`, `app`). An as-needed dose has no timing and records none.
- Check: iPhone: take one dose each from the widget, an alarm and Siri, then open the app → three `dose_taken` events with `via` `widget`, `alarm` and `siri`. They wait on the phone until the app opens (`packages/apple`, `native.spec.ts` and `KitTests.swift`).
- Check: phone: save the first medicine with reminders and allow notifications → one `notifications_answered` event with `allowed: true`; Don't allow → `false`.
- Check: phone: a purchase that fails → one `purchase_failed` event with nothing in it. A sign-in or a new account that fails → one `sign_in_failed` event carrying only `method` (`apple`, `google`, `email`) and `code`, our own error code. Cancelling either records nothing.

### PLT-9 Error reporting

- Does: Its own integration, with a local version.
- Surfaces: ios, server
- Check: phone: trigger the debug crash → the local adapter records it.
- Check: server: a request or a scheduled job (the dose and reminder job every minute, the daily catalog sync) that fails → the local adapter records it with the route pattern or job name, and the PostHog adapter sends no account, address or request detail.

### PLT-10 Release builds refuse local adapters

- Does: A release build stops if any integration still uses its local version.
- Surfaces: ios
- Check: a release build with a local AI or push adapter fails with a message that names it.

### PLT-11 Both languages everywhere

- Does: English and Brazilian Portuguese with typed keys, in plain words.
- Surfaces: ios, server
- Check: a typecheck fails on a missing key.
  - phone: pt-BR screenshots of Today, Medicines and the add review.

### PLT-12 The Capshug name only

- Does: No copy uses the old app's names.
- Surfaces: ios, server
- Check: a repository check fails on an old name in the product's copy and passes without it.

### PLT-13 Accessibility

- Does: Every control has a spoken label, including the pack bubbles and the icons.
- Surfaces: ios
- Check: phone: TalkBack reads a pack as "Losartana, 9 of 30 left".

### PLT-14 Working with no connection

- Does: Today shows the last loaded day, and Take, Skip, Snooze and Undo are queued until the phone is back online. On a connection that keeps failing, or while the server is busy, they keep trying. A change that makes the server crash ten times is dropped and the app says so, also when the app was closed in between and the dose had been marked as taken. Signing out warns when dose changes are waiting to sync. Cancel keeps them on the phone.
- Surfaces: ios
- Check: phone: airplane mode → Take → "Will sync" → Sign out → warning → Cancel → back online → server: the dose is taken at the original time. Airplane mode → Take → Undo → close the app → back online → reopen: the dose is still to take and the stock is unchanged.

### PLT-16 Update required

- Does: The phone app sends its version with every request. When it's below the minimum in Capshug's version file, the server answers `app_update_required`, and the app shows only "Update Capshug", with one button to the App Store. Someone signed in also sees Sign out and Delete account below it, the same steps as in Settings. Take, Skip, Snooze and Undo waiting on the phone stay there and are sent once the app is updated, if that happens within 7 days. A request with no version, sign-out and account deletion are never blocked, and a network error never shows the screen.
- Surfaces: ios, server
- Check: server: a version below the minimum gets 426 with the code, signed in or not; sign-out and account deletion don't. Phone: a development build against a local server with the minimum raised → the screen in both languages, and the button opens the App Store. On the screen, Sign out stops reminders on this phone and signs out, and Delete account deletes after both confirmations.

## After the first release

- **MED-7 Search medicines:** Find a medicine by name in a long list.
- **IMP-3 Import 4.x data still on the phone:** Read the SwiftData store of the old app's earlier versions, for people who never opened a 5.x version. Until then they're told their medicines are safe on the phone (IMP-1). Decided on 11 Dec 2026: no App Store session in October or November came from 4.x, so it's built only if the `import_checked` event shows 4.x-only phones after the release (#461).
- **IMP-4 Choose whether imported data counts in reports:** A switch that includes or leaves out imported doses in reports.
- **PPL-3 Share a person with another account:** A caregiver also gets the reminders and sees what was taken.
- **PLT-3 Android app:** Not published. The Android emulator runs the phone checks during work.
