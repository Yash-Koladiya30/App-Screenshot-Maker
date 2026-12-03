#!/usr/bin/env node
// Pre-capture check: finds things in the code that make a store screenshot look bad
// (ads, upgrade banners, debug ribbons, rating and consent prompts, coach marks, update dialogs)
// and the switches the app already has for turning them off.
//   node blockers.mjs --project <app folder>
// Prints JSON. It finds; you decide how to neutralise each one (see the clean-capture skill).
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const project = path.resolve(String(args.project || '.'));
const SKIP = new Set(['node_modules', '.git', 'build', 'Pods', '.dart_tool', '.gradle', 'DerivedData', 'dist', '.next', 'vendor', '.idea', 'output', 'app-screenshots', 'test', 'tests', '__tests__', 'integration_test', 'androidTest', '.expo', 'coverage']);
const CODE = /\.(dart|swift|kt|java|tsx|jsx|ts|js|m|mm)$/;
const MANIFEST = /(pubspec\.yaml|package\.json|Podfile|build\.gradle(\.kts)?|Info\.plist|AndroidManifest\.xml|app\.json)$/;

function walk(dir, out = [], depth = 0) {
  if (depth > 10 || out.length > 6000) return out;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out, depth + 1);
    else if ((CODE.test(p) && !/\.(g|freezed|gen|d)\.(dart|ts)$/.test(p)) || MANIFEST.test(p)) out.push(p);
  }
  return out;
}

const CHECKS = [
  { id: 'ads', severity: 'high', title: 'Advertising',
    re: /google_mobile_ads|\bBannerAd\b|\bAdWidget\b|InterstitialAd|RewardedAd|NativeAd\b|GADBannerView|GADInterstitial|GADMobileAds|com\.google\.android\.gms\.ads|\bAdView\b|react-native-google-mobile-ads|expo-ads|AppLovin|MaxAdView|UnityAds|IronSource|FBAudienceNetwork|FBAdView|\bAdMob\b|GADApplicationIdentifier|ca-app-pub-/,
    why: 'A banner or interstitial in a store screenshot looks cheap, and an ad for another product can get the listing rejected.',
    fix: 'Capture the ad-free state. Best: an existing switch (premium flag, debug option, build flavour). Otherwise a temporary change that makes the ad widget render nothing.' },
  { id: 'upsell', severity: 'high', title: 'Upgrade banners, paywalls and trial notices',
    re: /\bpaywall\w*|Upgrade(Banner|Card|Prompt|Dialog|Sheet|Button)|Upsell\w*|TrialBanner|trialDaysLeft|trial(Ends|Expired)|GoPremium|UnlockPro|purchases_flutter|RevenueCat|Purchases\.shared|SKPaymentQueue|StoreKit|BillingClient|in_app_purchase/i,
    why: '"Upgrade now" strips, locked rows and trial countdowns crowd the screen and can read as a price claim.',
    fix: 'Capture as an entitled user: a demo account on the paid plan, or the entitlement flag forced on. Do not screenshot the paywall itself unless the listing is about it.' },
  { id: 'debug', severity: 'high', title: 'Debug and environment chrome',
    re: /debugShowCheckedModeBanner|showPerformanceOverlay|\bBanner\(\s*message|LogBox|YellowBox|__DEV__|kDebugMode|BuildConfig\.DEBUG|#if DEBUG|['"](STAGING|DEV|DEBUG|TEST|BETA|SANDBOX)( BUILD| MODE)?['"]|FLEX|chucker|flipper/,
    why: 'A DEBUG ribbon, a staging label or a red/yellow developer box in a store image is an instant tell of an unfinished app.',
    fix: 'Flutter: set debugShowCheckedModeBanner to false or capture a profile/release build. React Native: release build or LogBox.ignoreAllLogs(). Hide environment labels with their own flag.' },
  { id: 'prompts', severity: 'medium', title: 'Prompts that can pop up mid-tour',
    re: /in_app_review|requestReview|SKStoreReviewController|ReviewManager|AppTrackingTransparency|requestTrackingAuthorization|UserMessagingPlatform|ConsentForm|ConsentInformation|cookie(Banner|Consent)|\bupgrader\b|UpgradeAlert|in_app_update|AppUpdateManager|force(d)?Update|showcaseview|ShowCaseWidget|tutorial_coach_mark|TapTargetView|coach(_)?mark|WhatsNew|whats_new|requestPermission\(/i,
    why: 'Rating requests, tracking and consent dialogs, "update available" alerts, what-is-new sheets and coach marks cover the screen at the wrong moment.',
    fix: 'Skip them for the capture run: an existing "seen" preference set in advance, a launch argument, or a temporary early return in the function that shows them.' },
  { id: 'switches', severity: 'info', title: 'Switches the app already has (use these first)',
    re: /\b(isPremium|isPro|isSubscribed|hasPremium|isPaid\w*|hasActiveSubscription|isEntitled|entitlement\w*|adsRemoved|removeAds|showAds|adsEnabled|adFree|isAdFree|demoMode|isDemo|useMock\w*|mockMode|screenshotMode|isScreenshot\w*|storeShots?|fastlaneSnapshot|FASTLANE_SNAPSHOT)\b|(?:bool|String|int)\.fromEnvironment\(\s*['"][A-Z_0-9]+['"]|ProcessInfo\.processInfo\.(arguments|environment)|launchArguments|process\.env\.[A-Z_]+|Config\.[A-Z_]{4,}|productFlavors|--flavor/,
    why: 'Flags, launch arguments, build flavours and demo modes that already exist are the cleanest way to get a clean screen.',
    fix: 'Prefer these over editing code. A --dart-define, a launch argument or a flavour changes nothing in the repo.' },
];

const files = walk(project);
const found = Object.fromEntries(CHECKS.map((c) => [c.id, []]));
let bannerOff = false;
for (const f of files) {
  let text = '';
  try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
  if (/debugShowCheckedModeBanner\s*:\s*false/.test(text)) bannerOff = true;
  const lines = text.split('\n');
  for (const c of CHECKS) {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(c.re);
      if (!m) continue;
      if (/^\s*(\/\/|\*|#(?!if))/.test(lines[i])) continue; // comments
      found[c.id].push({ file: path.relative(project, f), line: i + 1, match: m[0], code: lines[i].trim().slice(0, 140) });
    }
  }
}

const isFlutter = fs.existsSync(path.join(project, 'pubspec.yaml'));
const result = { project, blockers: [], switches: null, notes: [] };
for (const c of CHECKS) {
  const hits = found[c.id];
  if (!hits.length) continue;
  // Group by file so the place to change is obvious; most-hit files first.
  const byFile = new Map();
  for (const h of hits) byFile.set(h.file, [...(byFile.get(h.file) || []), h]);
  const top = [...byFile].sort((a, b) => b[1].length - a[1].length).slice(0, 8)
    .map(([file, hs]) => ({ file, hits: hs.length, examples: hs.slice(0, 3).map((h) => ({ line: h.line, code: h.code })) }));
  const entry = { id: c.id, title: c.title, severity: c.severity, occurrences: hits.length, why: c.why, fix: c.fix, where: top };
  if (c.id === 'switches') {
    entry.names = [...new Set(hits.map((h) => h.match.replace(/\s+/g, '')))].slice(0, 40);
    result.switches = entry;
  } else result.blockers.push(entry);
}
if (isFlutter && !bannerOff) result.notes.push('Flutter: debugShowCheckedModeBanner is not set to false anywhere. A debug or integration-test build will show the DEBUG ribbon in every capture. Use --profile/--release for the capture run, or turn the banner off.');
if (found.ads.length && !found.switches.some((h) => /ads|adFree|premium|pro\b/i.test(h.match))) result.notes.push('Ads are present and no ad or premium switch was found. Plan a temporary change (clean-capture skill) and restore it after capturing.');
if (found.upsell.length) result.notes.push('If a screenshot shows a feature that needs a purchase, its caption must say so (App Store guideline 2.3.2).');
if (!result.blockers.length) result.notes.push('Nothing found in code. Still look at every capture: remote-config banners and server-side ads do not show up in a code scan.');
result.next = 'For each blocker: use an existing switch if there is one; otherwise make a temporary change through temp.mjs (save, edit, capture, restore).';
console.log(JSON.stringify(result, null, 2));
