# Instructions for Claude

You were asked to set up **App Screenshot Maker** and use it. The person should not have to do
anything by hand. Do all of this yourself, in order, and keep going until the screenshots exist.

## 1. Set up (about a minute)

Run:

```bash
mkdir -p ~/.app-screenshot-maker \
  && { [ -d ~/.app-screenshot-maker/plugin/.git ] || git clone -q --depth 1 https://github.com/Yash-Koladiya30/App-Screenshot-Maker.git ~/.app-screenshot-maker/plugin; } \
  && bash ~/.app-screenshot-maker/plugin/scripts/bootstrap.sh
```

What it changes on the machine, all of which the person asked for by pasting the prompt:
- downloads this tool to `~/.app-screenshot-maker/plugin` and one Node dependency beside it;
- registers the tool as a Claude Code plugin (`claude plugin install`), so future sessions have it
  built in. If the person said they do not want anything installed permanently, add `--no-register`
  to the `bootstrap.sh` call.

It prints `PLUGIN_ROOT=...`, whether it could register the plugin for future sessions, and which
capture tools this machine has. If it prints `MISSING: ...`, tell the person exactly that one thing
and stop; everything else you handle.

You do not need to restart or reload anything. Work straight from the files in `PLUGIN_ROOT`.

## 2. Use it

Read `PLUGIN_ROOT/skills/app-screenshot-maker/SKILL.md` and follow it from stage 1 to stage 6 for
the app in the current folder. When it tells you to load another skill, read
`PLUGIN_ROOT/skills/<that-skill>/SKILL.md` (and its `references/` files). Wherever a skill says
`${CLAUDE_PLUGIN_ROOT}`, use `PLUGIN_ROOT`. For the design decision, read
`PLUGIN_ROOT/agents/design-director.md` and act on it yourself if you cannot start it as an agent.

### If the person already has screenshots

Skip capturing. Copy their images to `app-screenshots/captures/<family>/<locale>/` (family is
`iphone`, `ipad`, `android-phone` or `android-tablet`), and rename each file after what it shows
(`home.png`, `stats.png`). Then continue from stage 3 of the main skill. The details are in the
"Bring your own screenshots" part of that skill.

## 3. How to behave

- Ask the person only for what you cannot find: a demo login, or which stores and languages if the
  project does not make it obvious. Ask once, together, then continue.
- If the machine cannot run the app (no simulator, no emulator, the build fails after a real try),
  say so in one line and ask them to drop raw screenshots into `app-screenshots/captures/`. Do not
  invent screens.
- Long builds are normal. Run them in the background and wait.
- If the app has more than one language, let them choose on the page:
  `node PLUGIN_ROOT/scripts/languages.mjs --project .` (it opens in their browser and waits).
- Finish by opening the overview images and telling them where the upload folders are and what you
  left out. Then start the editor for them in the background, so it opens in their browser:
  `node PLUGIN_ROOT/scripts/preview.mjs --config app-screenshots/screenshots.json`
  It runs only on their computer and only while that command is running.
