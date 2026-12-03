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

## 3. How to behave

- Ask the person only for what you cannot find: a demo login, or which stores and languages if the
  project does not make it obvious. Ask once, together, then continue.
- If the machine cannot run the app (no simulator, no emulator, the build fails after a real try),
  say so in one line and ask them to drop raw screenshots into `app-screenshots/captures/`. Do not
  invent screens.
- Long builds are normal. Run them in the background and wait.
- Finish by opening the overview images and telling them where the upload folders are, what you
  left out, and how to open the editor:
  `node PLUGIN_ROOT/scripts/preview.mjs --config app-screenshots/screenshots.json`
