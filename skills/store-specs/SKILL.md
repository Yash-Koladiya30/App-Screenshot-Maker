---
name: store-specs
description: Exact App Store Connect and Google Play Console image requirements - screenshot pixel sizes per device, counts, formats, alpha rules, feature graphic, icon, content policy, and which exported folder goes in which upload slot. Use when exporting, validating or uploading store listing images, or when an upload is rejected (for example "file dimensions are invalid").
---

# Store image rules

Machine-readable copy: `${CLAUDE_PLUGIN_ROOT}/specs/stores.json` (the renderer and `validate.mjs`
read it). Checked against the official pages on 2026-12-03. Stores change these; if today is more
than a few months later, re-read the sources at the bottom and update the JSON first.

## App Store

| slot in App Store Connect | sizes accepted (portrait) | exported by default |
|---|---|---|
| iPhone 6.9" (Dynamic Island, large) | 1320x2868, 1290x2796, 1260x2736 | 1320x2868 |
| iPhone 6.5" (Face ID, large) | 1284x2778, 1242x2688 | 1284x2778 |
| iPhone 6.3" / 6.1" (Dynamic Island, medium) | 1206x2622, 1179x2556 | 1206x2622 |
| iPhone 6.1" / 5.8" (Face ID, medium) | 1170x2532, 1125x2436, 1080x2340 | on request |
| iPhone 5.5" (Home button) | 1242x2208 | on request |
| iPad 13" | 2064x2752, 2048x2732 | both |

- 1 to 10 images per device size, per language. Landscape is the same numbers swapped.
- PNG or JPEG. **No alpha channel or transparency.**
- Smaller sizes are scaled down from the largest set you provide, so the three default iPhone sizes
  and the iPad 13" size cover everything. iPad is needed only if the app runs on iPad.
- Apple's page names the medium Dynamic Island size as the required one and also still lists the
  large Face ID size as conditionally required. Uploading all three default sizes satisfies both.
- "File dimensions are invalid" at upload means the file was dropped into a slot for another size.
  Match the folder name to the slot in the table.
- Other platforms (not produced by this tool yet): Mac 2880x1800 / 2560x1600 / 1440x900 / 1280x800,
  Apple TV 3840x2160 / 1920x1080, Vision Pro 3840x2160, Watch 422x514 down to 312x390.

### Product page header (new in iOS 27 and iPadOS 27)

A wide image at the top of the product page. Optional, reviewed by App Review. Uploaded in App Store
Connect under the version's Product Page Information, "Header and Search Results" tab; it can also
be set per custom product page and as a product page optimisation treatment.

| asset | size | safe area for all text | exported |
|---|---|---|---|
| Product page header | 3840x1646 (21:9) | 1646x661 at x 1097, y 493 | `app-store-header/3840x1646` |
| Universal (header and search results) | 5244x2950 (16:9) | 1402x962 at x 1921, y 660 | `app-store-universal/5244x2950` |
| Search results only | 3:2, 1920x1280 to 3840x2560 | 2168x1030 at x 836, y 765 (on 3840x2560) | `app-store-search/3840x2560` |

- PNG only for the header and universal assets, **no alpha**.
- One image per placement. It is cropped differently on each device and orientation, so everything
  outside the safe area must be background only. The renderer keeps the phrase inside the safe area
  and fails the run if it cannot fit; the sheet image outlines the safe area in red.
- Text: "a short phrase that enhances your visual rather than describes it", localised for every
  language. Keep the focal point centred and extend the background to the full canvas.
- Not allowed: prices or discounts, URLs, copyright symbols, other platforms' logos, Apple
  accolades, unverifiable claims. Must suit a 4+ rating and relate to the app (guideline 2.3.14).
- A header video (21:9, 3840x1646, 5 to 30 seconds) is also accepted; this tool makes the image only.
- Upload one or the other: the dedicated header, or the universal asset if you also want it used in
  search results. Check the result in App Store Connect's Preview tool before submitting.

Review rules that affect screenshots (guideline 2.3):
- Show the app in use. Not only a splash, login or title art. More than half of each set must be the app in use.
- No features the app does not have. No prices or terms unrelated to the listing.
- Suitable for a 4+ audience even if the app is rated higher.
- No other platform's names, icons or devices, including in status bars.
- Use fictional account data, and only material you have rights to.

## Google Play

| slot in Play Console | rule | exported |
|---|---|---|
| Phone screenshots | 2 to 8. Each side 320 to 3840 px. Long side at most 2.3x the short side. 9:16 or 16:9. | 1080x1920 |
| 7-inch tablet screenshots | up to 8, at least 4 if provided. 1080 to 7680 px, 9:16 or 16:9. | 1200x1920 |
| 10-inch tablet screenshots | same | 1600x2560 |
| Feature graphic | exactly 1024x500 | 1024x500 |
| App icon | exactly 512x512, 32-bit PNG, up to 1024 KB | not produced; export from the project's icon |

- JPEG or 24-bit PNG, **no alpha**, up to 8 MB each.
- At least 4 screenshots of 1080 px or more are needed to be eligible for Play recommendations (3 for games).
- Because the maximum is 8, slides after the eighth are left out of Play sets. Put the strongest eight first.

Play content rules for screenshots and the feature graphic:
- Not allowed: ranking or performance claims ("#1", "Best", "Top", "Popular"), awards, testimonials,
  prices and promotions ("Free", "Sale", "10% off"), "New", download counts, and calls to action
  ("Download now", "Try now").
- Taglines should take at most 20% of the image. Avoid small text.
- Guidance, not policy: avoid device imagery in the feature graphic because it dates quickly.
- Status bar: no carrier name or notifications; full battery, Wi-Fi and signal.

`validate.mjs --config` flags these words in your captions.

## Where each exported folder goes

```
output/app-store/iphone/1320x2868/<locale>/   -> iPhone 6.9" Display
output/app-store/iphone/1284x2778/<locale>/   -> iPhone 6.5" Display
output/app-store/iphone/1206x2622/<locale>/   -> iPhone 6.3" / 6.1" Display
output/app-store/ipad/2064x2752/<locale>/     -> iPad 13" Display
output/app-store/ipad/2048x2732/<locale>/     -> iPad 12.9" Display (same slot family)
output/app-store/app-store-header/3840x1646/<locale>/    -> Header and Search Results > Header
output/app-store/app-store-universal/5244x2950/<locale>/ -> Header and Search Results > Universal
output/app-store/app-store-search/3840x2560/<locale>/    -> Header and Search Results > Search Results
output/google-play/android-phone/1080x1920/   -> Phone screenshots
output/google-play/android-tablet-7/1200x1920/  -> 7-inch tablet screenshots
output/google-play/android-tablet-10/1600x2560/ -> 10-inch tablet screenshots
output/google-play/feature-graphic/1024x500/  -> Feature graphic
```

To export an extra size, add it under `"sizes"` in the config, for example
`"sizes": { "iphone": ["1320x2868", "1125x2436"] }`, or pass `--all-sizes`.

## Sources
- https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications
- https://developer.apple.com/app-store/review/guidelines/ (2.3)
- https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications
- https://developer.apple.com/app-store/asset-best-practices/
- https://support.google.com/googleplay/android-developer/answer/9866151
- https://support.google.com/googleplay/android-developer/answer/9898842
