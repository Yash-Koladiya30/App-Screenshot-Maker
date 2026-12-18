---
name: app-analysis
description: Work out an app's main functionality from its source code and decide which screens deserve a store screenshot - scans navigation, start screen, feature folders, screens, permissions and existing listing text, then produces a ranked screen plan with evidence. Use before capturing or designing store screenshots, or when asked what an app's core features are for marketing.
---

# Find what the app is really for

Screenshots fail when they show what was easy to capture instead of what the app is for. Decide
from evidence in the code, in this order. Do not skip to capturing.

## 1. Scan

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/scan.mjs --project <app folder>
```

It prints: what the app says about itself (`about`, `existingListing`), where it starts
(`startsAt`), what sits in its main navigation (`tabsInOrder`, `mainNavigationRoutes`), feature
folders by code size, screens ranked by weight, button labels, OS permissions with their stated
reasons, languages, and signals (dark mode, offline, camera, maps, paid features).

If the project has no screen code (a design-only repo, or the person only supplied screenshots),
the lists come back empty. That is expected: base the plan on the README, any store text and the
screenshots themselves, skip the "route found in the code" check in step 5, and say in the plan
that it rests on those.

The scan ranks; it does not decide. Labels are often localised, so lists can be empty: then read
the file that builds the main navigation.

## 2. Read, in this order

1. **The start screen** (`startsAt.screen`). What the user sees first after sign-in is the app's own
   answer to "what is this for". Find its main button and its main number.
2. **The main navigation file** and each destination in it. Their order is the team's own priority.
3. **The two or three largest feature folders** that are not settings or auth. Size shows where the
   effort went, and effort follows value.
4. **Permission reasons** (`permissions[].why`). "Used to verify you are on site when clocking in"
   names a feature in the user's language.
5. **Onboarding and paywall copy**, and any existing store listing. That is the pitch the team already chose.
6. **Models and API calls** of the top features, to learn the nouns (shift, invoice, workout) and
   the states worth showing (running, approved, overdue).

If there are separate roles (worker and manager, buyer and seller), note which screens belong to
which. A listing usually leads with the role that installs the app.

## 3. Write the answer down

Before choosing screens, state these four lines. If you cannot, read more.

- **Who** installs it, in five words.
- **The job**: what they get done, as a verb phrase ("track hours and get paid correctly").
- **The core loop**: the three or four actions done every day, in order.
- **The difference**: what this app does that the obvious alternatives do not. Look for the feature
  with unusual code weight or an unusual permission (kiosk mode, offline, GPS check, scanning).

## 4. Build the screen plan

List 8 to 12 candidate moments, then keep the best 6 to 10. A moment is a screen **in a state**:
"Home with a shift running at 4h 12m", not "Home".

Score each candidate 0 to 2 on each line and keep the highest totals:

| test | 2 points when |
|---|---|
| Core | it is part of the daily core loop |
| Proof | the screen visibly shows the outcome (a total, a status, a finished thing), not a form |
| Different | rivals do not have it, or do it worse |
| Readable | one glance at phone-thumbnail size tells what it is |
| Real | it can be reached and filled with believable data on this machine |

Rules:
- Never plan login, sign-up, splash, onboarding, permission prompts, settings, profile, empty lists
  or error states. Apple rejects sets built from those, and they sell nothing.
- At most one screen per feature, unless a list and its detail tell a stronger story as a pair.
- No two rows may end up showing the same content. If two moments live in one document or one
  project, write different demo data for each in the "data needed" column.
- Cover the core loop before any side feature.
- Prefer a state with data over a state without: a week with shifts, a chart with bars, a list of 4 to 8 rows.
- If the app supports dark mode and looks good in it, plan one dark capture.

Output the plan as a table and keep it in `app-screenshots/plan.md`:

```
| # | capture name | screen and state | why (evidence: file or scan field) | how to reach it | data needed |
```

Mark the three highest-scoring rows as the **first three**. Then load the `first-three` skill
before writing any caption.

## 5. Check the plan against reality

- Every row names a route or a tap path you found in the code, not a guess.
- Every row's data can be produced: a seed script, a demo account, or an API call in the tour.
- Device families are checked, not assumed: iOS `TARGETED_DEVICE_FAMILY` (`1` is iPhone only) or
  `UIDeviceFamily`; Android large-screen support. Do not plan a tablet set for a phone-only app, and
  say so in the plan.
- If a row cannot be captured, replace it with the next candidate. Do not keep a row you will have to fake.
- Tell the user the four lines from step 3 and the plan in two or three sentences before the long
  capture run, so a wrong reading of the app is caught early. Do not wait for an answer unless they stop you.
