# Flutter tours

Setup in the app:
```yaml
# pubspec.yaml
dev_dependencies:
  integration_test:
    sdk: flutter
```
Copy the template to `integration_test/app_screenshots_test.dart`, replace `YOUR_APP`, and write the tour.

Finding things to tap, most to least reliable: `find.byKey(const Key('...'))`, `find.byIcon(Icons.x)`,
`find.text('Label')`, `find.byType(Widget)`. Read the screen's source to learn its keys and labels
instead of guessing. For bottom navigation, tap the tab's label or icon.

Useful patterns:
- Wait for data: loop `await t.pump(const Duration(milliseconds: 200))` until `find.text('...')`
  finds something, with an upper bound, rather than a fixed sleep.
- Scroll into view: `await t.scrollUntilVisible(finder, 300, scrollable: find.byType(Scrollable).first)`.
- Skip onboarding with a `--dart-define` flag the app already supports, or tap through it once.
- States that need a server action (clocked in, an order placed) are more reliable when created
  through the app's API from the test, or by a seed script before the run, than by tapping through.
- Avoid actions that raise an OS prompt (location, camera, notifications). The capture script grants
  permissions, but a prompt already on screen will cover every later shot.

Run with the project's own flags (`--dart-define-from-file=...`, `--flavor ...`) after `flutter test
integration_test/app_screenshots_test.dart -d <device>`. The first iOS build is slow; let it run.

Landscape: simulators cannot be rotated from a script reliably. If landscape shots are needed, ask
the user to rotate the simulator, or capture by hand.
