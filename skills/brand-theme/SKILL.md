---
name: brand-theme
description: Find an app's own brand colour, font and icon from its source code and screens, and turn them into the theme for its store screenshots. Use before composing store screenshots, or when the user says the screenshots should match the app's theme or colours.
---

# The app's own theme

Run:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/theme.mjs --project <app folder> --captures <a captures folder>
```

It reads colour declarations (Flutter `ColorScheme`/`seedColor`, Android `colors.xml` and Compose
`Color.kt`, iOS colour sets, Expo `app.json`, Tailwind and theme files), measures the icon and the
captures, and prints ranked `candidates`, the `icon` path, the app's `fonts`, and `uiMode`.

## Decide, do not just accept

1. Open the icon and two captures. The brand colour is the one a user would name: the colour of the
   primary button, the active tab, the icon. It is not a status colour (success green, error red,
   warning amber) and not a neutral.
2. `confidence: "declared in source"` is usually right. `"measured from pixels"` needs your eyes:
   many apps declare a black or white `primary` and carry the brand in an accent.
3. If two colours are both clearly brand, use the more saturated one as `brand`. If the app is
   truly monochrome, use its ink colour as `brand`; the set will be black, white and grey, which is
   correct for that app.
4. Take the exact hex from source when a measured candidate is close to a declared one.

## Write the theme

```json
"theme": {
  "brand": "<chosen hex>",
  "font": { "family": "<family>", "files": [ { "path": "<relative path>", "weight": 700 } ] }
}
```

- **Font**: use the app's own font files from `fonts` (include the heaviest weight available and a
  medium). If the app uses a font package with no files in the project, leave `font` out and the
  system font is used; do not download fonts without telling the user and checking the licence.
  Set `headlineWeight` to the heaviest weight you actually supplied.
- **ink / paper**: leave them out unless the app has a distinctive dark or off-white surface, then
  copy those exact values.
- **finish**: `dark` device bodies suit most apps; use `light` when the set is mostly dark tone.
- Note `uiMode` for the design decision. Tone order is decided in `design-director`, not here.

The renderer derives every tone and keeps accent text readable, so do not invent extra colours.
