---
name: localization
description: Make store screenshots in several languages - detect which languages the app is really translated into, ask the person to choose on a page that opens in their browser, capture the app in each language, translate the captions properly, and render and check each language's set including right-to-left. Use when the person wants screenshots in more than one language, mentions localisation or a specific market, or the project contains translations.
---

# Screenshots in more than one language

A localised set is the app shown **in that language** under captions **written for that market**.
A Spanish caption over an English screen is not localised; it is a mismatch, and shoppers see it.

`$S` is `${CLAUDE_PLUGIN_ROOT}/scripts`.

## 1. Find out what the app really has

```bash
node $S/languages.mjs --project <app folder> --detect
```

It reads the project's own evidence: Flutter `.arb` files and `supportedLocales`, iOS `.lproj`
folders, string catalogs and known regions, Android `values-xx/strings.xml` and locale config,
`locales/`, `i18n/` and `translations/` folders, and language lists in code. For each language it
gives the name, where it was found, how many strings it has and how complete it is against the
fullest language, and whether it is right-to-left. Do not offer a language from memory or habit;
offer what this lists.

## 2. Ask the person, on the page

Do this whenever the app has more than one language, and before any long capture run:

```bash
node $S/languages.mjs --project <app folder>
```

A page opens in their browser listing the languages found, with complete ones pre-ticked, partly
translated ones flagged, and a box for a language the app does not have yet. The command waits
(ten minutes by default), then prints their answer as JSON, saves it to
`app-screenshots/languages.json`, and writes `locales` into `screenshots.json` if it exists.

Tell the person in chat, in one line, that the page has opened and what it is for.

- Exit code 2 means nobody answered. Do not guess: ask in chat, listing the detected languages by
  name, and carry on with the base language meanwhile.
- No desktop or browser (a remote session): run with `--no-open`, give them the printed address if
  they can reach it, otherwise ask in chat.
- If only one language exists and they did not ask for more, skip the page and say which language
  you are using.

Read the answer carefully:
- `selected`: make a full set for each.
- `notInProject`: the app has no strings for these. You can translate the captions, but the screens
  will stay in the base language. Say this plainly and ask whether they still want it.
- A language under about 80% complete: warn that some screens will show base-language text, and
  check each capture for it.

## 3. Capture the app in each language

One capture run per language, into `captures/<family>/<locale>/` with the same screen names.

| platform | how to switch language |
|---|---|
| iOS simulator | `capture-ios.sh --locale es_ES ...` sets the simulator's language and region before the app starts |
| Android | `capture-android.sh --locale es-ES --package <id> ...` sets the app's language (Android 13+); otherwise change the device language in settings or with the app's own language switch |
| Any app with its own language setting | Set it through the app's stored preference, a launch argument or `--dart-define` before the tour; this is the most reliable |
| Flutter | The app follows the device unless it stores its own choice; check how `locale` is set in `MaterialApp` |

After each run look at the captures: every label is in the right language, dates and currency match
the market, nothing is cut off (German and Russian run long), and right-to-left languages are
mirrored by the app itself.

Demo data should fit the market too where it shows: names, addresses, currency. Use what the
project's seed offers; do not hand-edit captures.

## 4. Write the captions for each market

Put every caption in `screenshots.json` as `{ "en": "...", "es": "...", "de": "..." }`.

- **Translate the meaning, not the words.** Idioms and wordplay rarely survive; write the line a
  native copywriter would.
- **Keep it as short as the original.** German, French, Russian and Finnish run 20 to 35% longer:
  choose shorter words rather than letting the renderer shrink the text. Keep two lines.
- **Break lines on sense**, with `\n` placed where a native reader would pause. For Chinese,
  Japanese and Korean, never break inside a word or before closing punctuation.
- **Emphasis moves.** Put `*...*` around the words that carry the meaning in that language, not the
  words in the same position as English.
- **Search words differ by market.** Redo the keyword check from `aso-copy` per language: the term
  people type in Spanish is not the dictionary translation of the English one.
- **Tone:** formal or informal "you" follows what the app's own strings use in that language.
- **Region matters:** `es-ES` and `es-MX`, `pt-PT` and `pt-BR`, `zh-Hans` and `zh-Hant` are
  different listings. Do not reuse one for the other without checking vocabulary.
- **Numbers and units** in captions follow the market: decimal comma, currency, 24-hour time.
- **Store word rules** apply in every language: no "free", "best", "number one" or their translations.

If you are not confident in a language, say so and recommend a native check before upload. Do not
present machine translation as final copy.

**The header is a caption too.** Give `header.headline` and `header.sub` per language exactly like
the slides. When languages are kept in separate config files, copy the `header` block into each and
translate it; never drop it. Check the header sheet of every language, not only English.

## 5. Render and check each language

`render.mjs` renders every language in `locales` and writes a sheet and a hook image for each.
It warns, once per language, when a screen has no capture in that language or a slide has no
caption in it. Treat those warnings as unfinished work, not as advice.

For each language open the hook image and the sheet:
- [ ] Screens and captions are in the same language on every image.
- [ ] No headline shrank or ran to three lines (shorten the words).
- [ ] The accent words are the right words.
- [ ] Right-to-left sets: text starts from the right, the row reads right to left, and no device
      continues off the right edge (the renderer turns `bleed` off for these languages).
- [ ] Fonts: the app's font may lack the script (Arabic, Chinese, Thai...). If letters fall back to
      a different face, leave `theme.font` out for that run so the system font is used throughout.

The editor shows a Language menu; captions edited there are saved for that language only.

## 6. Hand over per language

Output folders end in the language code: `.../1320x2868/es/`. Each store wants its own code for the
upload slot:

| language | App Store Connect | Play Console |
|---|---|---|
| English | English (U.S.) `en-US`, English (U.K.) `en-GB` | `en-US`, `en-GB` |
| Spanish | Spanish (Spain) `es-ES`, Spanish (Mexico) `es-MX` | `es-ES`, `es-419` (Latin America) |
| Portuguese | Portuguese (Brazil) `pt-BR`, Portuguese (Portugal) `pt-PT` | `pt-BR`, `pt-PT` |
| French | French `fr-FR`, French (Canada) `fr-CA` | `fr-FR`, `fr-CA` |
| German | German `de-DE` | `de-DE` |
| Chinese | Chinese (Simplified) `zh-Hans`, Chinese (Traditional) `zh-Hant` | `zh-CN`, `zh-TW` |
| Arabic | Arabic `ar-SA` | `ar` |
| Hindi | Hindi `hi` | `hi-IN` |
| Japanese, Korean | `ja`, `ko` | `ja-JP`, `ko-KR` |

Check the store's own language list for any language not here. Tell the person which folder goes
to which store language, and list any language where screens or captions are incomplete.
