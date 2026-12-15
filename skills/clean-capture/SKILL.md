---
name: clean-capture
description: Get an app into a clean, store-ready state before capturing screenshots - find and temporarily switch off ads, upgrade banners, paywalls, trial notices, debug ribbons, staging labels, rating and consent prompts, update alerts and coach marks, then restore the code exactly. Use before capturing store screenshots, or when a capture shows an ad, a banner, a popup or anything that is not the app's real content.
---

# A clean screen before any capture

Think like the person whose name is on the listing. Before you capture, ask of every screen:
**"Is there anything here I would be embarrassed to see in the store?"** An ad banner. A red
"Upgrade" strip. A DEBUG ribbon. "3 days left in trial". A rating popup. A half-loaded list.
A test name. Find these before the long capture run, not after it.

`$S` is `${CLAUDE_PLUGIN_ROOT}/scripts`.

## 1. Look for trouble in the code first

```bash
node $S/blockers.mjs --project <app folder>
```

It reports, with file and line: advertising, upgrade banners and paywalls, debug and environment
chrome, prompts that can pop up mid-tour, and the switches the app already has (premium flags,
`--dart-define` names, launch arguments, demo modes, build flavours).

A code scan cannot see everything. Banners driven by remote config, server-side ads, "what's new"
sheets and maintenance notices only show at run time. So also do step 4 every time.

## 2. Choose the gentlest fix that works

For each blocker, go down this ladder and stop at the first rung that works. Lower rungs touch
more, so they need more care.

| rung | fix | touches the repo? |
|---|---|---|
| 1 | **A switch that already exists**: a premium or ad-free flag, a `--dart-define`, a launch argument, a build flavour, a debug menu, a demo mode | no |
| 2 | **Account state**: a demo account on the paid plan, a seeded user who has finished onboarding, a "do not show again" preference set before the tour | no |
| 3 | **Build type**: a profile or release build removes the Flutter DEBUG ribbon and React Native's developer boxes | no |
| 4 | **Run-time setup in the tour**: dismiss the dialog once, write the stored preference, call the API that marks a tip as seen | no |
| 5 | **A temporary code change**, saved and restored with `temp.mjs` | yes, briefly |

A throwaway copy of the project outside the repo (`rsync -a --exclude .git <app>/ <scratch>/src/`),
built from there, is the safest form of rung 5 when several files must change (a capture driver,
prompts off, simulator fixes): the real checkout is never touched and nothing needs restoring.
The same rules apply to the copy: behaviour only, never content.

Typical fixes:

| problem | first try | if that fails |
|---|---|---|
| Ad banners, interstitials | An existing `isPremium` / `adsRemoved` / `showAds` flag forced for the run | Rung 5: make the one ad widget return an empty box, or return early from the function that loads ads |
| "Upgrade" strips, locked rows, trial countdown | A demo account that has the paid plan | Rung 5: force the entitlement check to true in the one place it is read |
| Flutter DEBUG ribbon | `--profile` or `--release` for the capture run | Rung 5: `debugShowCheckedModeBanner: false` |
| React Native yellow/red boxes | Release build | Rung 5: `LogBox.ignoreAllLogs()` at start-up |
| Staging / DEV label | Point the build at production config or the label's own flag | Rung 5: hide the label widget |
| Rating prompt, tracking prompt, consent form | Pre-set the "already asked" state; grant permissions with the capture script | Rung 5: early return in the function that shows it |
| Notification prompt, Apple account sign-in sheet | Not grantable with `simctl privacy`. Pre-set the entitlement in stored preferences so no receipt check runs | Rung 5: early return in the receipt check; make the notification request a no-op (`StoreShotsDriver` does this) |
| "Update available", "What's new" | Set the stored "seen version" before the tour | Rung 5: early return |
| Coach marks, tooltips, onboarding tips | Mark onboarding complete in stored preferences | Rung 5: early return |
| Empty lists, zero totals | Seed or demo data (see `app-capture`) | Never fake data in the UI code |

Never use a real customer's paid account, and never buy a subscription to make a capture.

## 3. Temporary code changes: the only safe way

A change made for screenshots that ships by accident (ads off for everyone, everyone treated as
paying) is a real loss for the app's owner. So every rung-5 change goes through `temp.mjs`, with no
exceptions:

```bash
node $S/temp.mjs save lib/widgets/ad_banner.dart --project <app> --why "hide ads for store captures"
#   ... now edit that file ...
node $S/temp.mjs status  --project <app>     # what is changed right now
node $S/temp.mjs diff    --project <app>     # exactly what the changes are
#   ... capture ...
node $S/temp.mjs restore --project <app>     # originals back, checked byte for byte
```

Rules:
1. **Save before you edit**, every file, every time. `save` keeps the original; `restore` puts it
   back and verifies it matches.
2. **Tell the person first**, in one or two lines: what you will change, in which file, and that it
   will be restored. Then continue; do not wait unless they object.
3. **Smallest change that works.** One early return or one forced value in one place. Mark the line
   with a comment containing `TEMP store captures`. Do not refactor, rename or reformat.
4. **Change behaviour, not content.** Hiding an ad or a banner is fine. Adding data, features or UI
   that the app does not have is not.
5. **Never commit, push, build a release or upload** while changes are pending.
6. **Restore as soon as capturing ends**, including when the run fails or you stop for any reason.
   Restore before you start composing.
7. **Prove it is clean**: `temp.mjs status` must say "clean", and `git status` must show no changes
   to source files beyond what was there before you started. `validate.mjs` fails the whole run
   while a temporary change is still pending.
8. If a restore reports a mismatch, stop and tell the person at once, with the backup folder path.

## 4. Look at every capture with the owner's eyes

After capturing, open each image and check for what the code scan could not know:

- [ ] No ad, sponsored row, or promotion for another product.
- [ ] No upgrade strip, lock icon on the featured content, trial countdown or price.
- [ ] No DEBUG ribbon, environment label, developer overlay or performance graph.
- [ ] No system or in-app dialog, toast, tooltip, coach mark or snackbar.
- [ ] No spinner, skeleton, "no data yet", zero total or broken image.
- [ ] No keyboard, text cursor or half-typed field.
- [ ] No real person's name, email, phone number, address, face or location.
- [ ] No joke, test or placeholder text ("test", "asdf", "lorem"), no offensive word in user content.
- [ ] No notification badge with a silly count, no low battery, no carrier name.
- [ ] Dates and times look current and plausible; nothing in the past year or far future by accident.
- [ ] The language matches the listing's language, including dates and currency.
- [ ] The screen is the same on every device family (the tablet set is not showing a different account).

If any image fails, fix the cause and recapture that screen. Do not crop, paint over or edit the image.

## 5. Stay honest

Hiding ads is presentation. Showing paid features as if they were free is a claim. Apple's guideline
2.3.2 asks that screenshots make clear when featured content needs an extra purchase.

- If you captured as a paying user, list for the person which screens show paid-only features.
- A slide that features a paid-only feature says so in its caption or sub line ("with Pro", "on the
  Team plan"). Do not hide it in small print.
- Lead the first three with features every user gets, unless the listing is for the paid app itself.
- Never show a feature that does not exist, even behind a paywall.

In the hand-over, say in one line what you switched off for the captures and that the code was
restored.
