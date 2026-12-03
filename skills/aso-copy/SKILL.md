---
name: aso-copy
description: Write the captions for store screenshots and choose their order using App Store Optimisation practice - free keyword research, benefit-led headlines, first-three-screens rule, store word bans, localisation. Use when writing or reviewing screenshot headlines, ordering a screenshot set, or when the user asks about ASO for listing images.
---

# Captions and order

## What screenshots can and cannot do (say this honestly)

- Screenshots affect **conversion**: the share of people who see the listing and install. That is
  measurable. Published tests report roughly 4 to 6% from single changes and 12 to 25% in winning
  case studies, but those are vendors' winners; many tests are flat or negative.
- Screenshots do **not** directly change search ranking on either store. Apple lists title,
  subtitle, keyword field and category; Google lists title, description, ratings and installs.
  Reports from 2025 that Apple reads caption text are contested, and controlled checks found no
  strong evidence. Any ranking effect comes indirectly, through more installs.
- So: never promise a rank. Use search terms in captions so the image matches what the person just
  searched for, and tell the user to put keywords in the indexed fields.

## Step 1. Find the words people search (free)

1. From the app, list 5 to 10 seed terms: what it is, who it is for, the job it does.
2. For each seed, look at App Store and Play search suggestions (the autocomplete list) for the
   target country, and note the phrases that recur. If you have web search, also read the titles and
   subtitles of the top 5 competing apps for the two best seeds.
3. Keep 6 to 10 phrases real people type. Prefer specific phrases over one broad word.
4. Give the user this list too. It belongs in the title, subtitle and (Apple) the 100-character
   keyword field, or (Play) the short and full description.

If you cannot reach the stores, work from the app and the user's description, and say the keyword
list is unverified.

## Step 2. Order the story

Only the first one to three images show in iOS search results, and few visitors swipe past the
fourth. Order by importance, not by the app's menu:

1. **The promise.** What the app does for me, with the single best screen.
2. **The main proof.** The feature most people came for.
3. **The differentiator.** What rivals lack.
4. to 7. One further benefit each, strongest first.
8. Trust or breadth: works offline, privacy, integrations, "also inside".

On Play only eight are kept, so anything optional goes ninth or later.

## Step 3. Write each caption

Defaults (industry practice, not laws):
- Headline of 2 to 5 words per line, two lines. Read it at arm's length on a phone; if you have to
  try, it is too long.
- Lead with what the user gets, in their words: "Timesheets that fill themselves", not
  "Automated timesheet module".
- Start with a verb or the outcome. One idea. No "and" joining two features.
- Use one search phrase from step 1 where it reads naturally, mostly in slides 1 to 3.
- The sub line is optional: one plain sentence that adds a fact (how, for whom, how fast).
- Sentence case. No exclamation marks. No emoji. Full stop only for a deliberate two-beat line.
- The headline must be true of the screen shown under it.

Avoid the filler that makes copy read as generated: "seamless", "effortless", "revolutionary",
"unlock", "supercharge", "elevate", "all-in-one", "powered by AI", "your ultimate", "say goodbye to".
Say the concrete thing instead.

## Step 4. Store word check

Not allowed or discouraged in listing images: "#1", "Best", "Top", "New", "Popular", "Free",
"Sale", "Discount", prices, awards, testimonials, download counts, "Download now", "Try now".
On the App Store never mention Android or Google Play. `validate.mjs --config` flags these.
Do not claim anything the app cannot do.

## Step 5. Localise

Both stores recommend localised screenshots, and published cases show gains. For each locale:
translate the meaning, not the words; keep the line count; capture the app in that language too so
the screen and caption match. Put translations in the config as `{ "en": "...", "es": "..." }`.

## Step 6. Tell the user how to verify

- App Store: product page optimisation, up to three treatments against the original.
- Google Play: store listing experiments, one asset type at a time.
Change one thing per test (first screenshot, or caption style), and wait for the store to report confidence.
