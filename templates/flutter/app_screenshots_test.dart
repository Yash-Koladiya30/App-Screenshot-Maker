// Store screenshot tour. Copy to integration_test/app_screenshots_test.dart and edit the tour.
//
// It drives the real app and prints `APP_SCREENSHOT <name>` when a screen is ready.
// capture-ios.sh / capture-android.sh watch for that line and take a real device
// screenshot (status bar included), so nothing here needs a screenshot plugin.
//
// Needs in pubspec.yaml dev_dependencies:  integration_test: { sdk: flutter }
// ignore: unused_import
import 'package:flutter/material.dart'; // Key, Icons for your finders
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:YOUR_APP/main.dart' as app; // TODO: your package name

Future<void> shot(WidgetTester t, String name) async {
  await settle(t);
  // ignore: avoid_print
  print('APP_SCREENSHOT $name');
  // Give the host time to grab the frame before the tour moves on.
  await Future<void>.delayed(const Duration(seconds: 2));
}

/// pumpAndSettle never returns while a spinner or ticking clock is on screen, so pump in steps.
Future<void> settle(WidgetTester t, [int seconds = 2]) async {
  for (var i = 0; i < seconds * 5; i++) {
    await t.pump(const Duration(milliseconds: 200));
  }
}

Future<void> tapText(WidgetTester t, String text) async {
  await t.tap(find.text(text).first);
  await settle(t);
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('store screenshots', (t) async {
    app.main();
    await settle(t, 4);

    // --- Sign in with the demo account (pass with --dart-define, never hard-code real ones) ---
    // await t.enterText(find.byKey(const Key('email')), const String.fromEnvironment('DEMO_EMAIL'));
    // await t.enterText(find.byKey(const Key('password')), const String.fromEnvironment('DEMO_PASSWORD'));
    // await tapText(t, 'Sign in');
    // await settle(t, 4);

    // --- The tour: one `shot` per screen you want in the listing ---
    await shot(t, 'home');
    // await tapText(t, 'Schedule');
    // await shot(t, 'schedule');
  }, timeout: const Timeout(Duration(minutes: 15)));
}
