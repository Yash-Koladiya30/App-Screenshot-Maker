#!/usr/bin/env node
// Inventory of an app's code: what it is, how it is navigated, which screens carry the most
// weight, what it asks permission for. Evidence for deciding the app's main functionality.
//   node scan.mjs --project <app folder>
// Prints JSON. It ranks; it does not decide. Read the top files before choosing screens.
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const project = path.resolve(String(args.project || '.'));
const SKIP = new Set(['node_modules', '.git', 'build', 'Pods', '.dart_tool', '.gradle', 'DerivedData', 'dist', '.next', 'vendor', '.idea', 'output', 'app-screenshots', 'test', 'tests', '__tests__', 'integration_test', 'androidTest', 'generated', '.expo', 'coverage']);
const CODE = /\.(dart|swift|kt|java|tsx|jsx|ts|js)$/;

function walk(dir, test, out = [], depth = 0) {
  if (depth > 10 || out.length > 6000) return out;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, test, out, depth + 1);
    else if (test(p)) out.push(p);
  }
  return out;
}
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const rel = (f) => path.relative(project, f);
const uniq = (a) => [...new Set(a)];
const has = (f) => fs.existsSync(path.join(project, f));

const framework = has('pubspec.yaml') ? 'flutter'
  : has('app.json') || /"react-native"/.test(read(path.join(project, 'package.json'))) ? 'react-native'
  : walk(project, (p) => p.endsWith('project.pbxproj')).length ? 'ios'
  : has('build.gradle') || has('build.gradle.kts') || has('settings.gradle') || has('settings.gradle.kts') ? 'android' : 'unknown';

// ---- What the app says about itself ---------------------------------------------
const about = {};
const pub = read(path.join(project, 'pubspec.yaml'));
if (pub) about.pubspecDescription = pub.match(/^description:\s*["']?(.+?)["']?\s*$/m)?.[1];
try { const pkg = JSON.parse(read(path.join(project, 'package.json'))); about.packageDescription = pkg.description; } catch { /* none */ }
try { const e = JSON.parse(read(path.join(project, 'app.json'))); about.expoName = e.expo?.name ?? e.name; about.expoDescription = e.expo?.description; } catch { /* none */ }
for (const f of walk(project, (p) => /res[\\/]values[\\/]strings\.xml$/.test(p)).slice(0, 2)) about.androidAppName ??= read(f).match(/<string name="app_name">([^<]+)</)?.[1];
for (const f of walk(project, (p) => /Info\.plist$/.test(p) && !/Tests|Pods/.test(p)).slice(0, 4)) {
  const s = read(f);
  about.iosDisplayName ??= s.match(/<key>CFBundleDisplayName<\/key>\s*<string>([^<$]+)</)?.[1];
}
const readme = ['README.md', 'readme.md', 'README'].map((f) => read(path.join(project, f))).find(Boolean);
if (readme) about.readmeStart = readme.replace(/<[^>]+>|!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').slice(0, 700);
// Existing store listing text is the strongest statement of what the app is for.
const listing = {};
for (const f of walk(project, (p) => /fastlane[\\/]metadata[\\/].*(en-US|en-GB|en_US)[\\/](name|title|subtitle|short_description|keywords|promotional_text|full_description|description)\.txt$/.test(p))) {
  listing[rel(f)] = read(f).trim().slice(0, 600);
}

// ---- Code files -------------------------------------------------------------------
const files = walk(project, (p) => CODE.test(p) && !/\.(g|freezed|gen|d)\.(dart|ts)$/.test(p) && !/\.(test|spec)\.[jt]sx?$/.test(p));
const src = new Map(files.map((f) => [f, read(f)]));

// ---- Navigation: the app's own statement of what matters, in its own order ----------
const tabs = [], routes = [];
const tabRe = [
  /(?:NavigationDestination|BottomNavigationBarItem|NavigationRailDestination|GButton|SalomonBottomBarItem)\s*\([^)]{0,300}?(?:label|title|text)\s*:\s*(?:const\s+)?(?:Text\(\s*)?['"]([^'"\n]{2,24})['"]/gs,
  /Tab\(\s*(?:text|child:\s*Text\()\s*:?\s*['"]([^'"\n]{2,24})['"]/g,
  /<(?:Tab|Tabs|BottomTab)\.Screen[^>]*?name=["']([^"']+)["']/g,
  /tabBarLabel\s*:\s*["']([^"']+)["']/g,
  /\.tabItem\s*\{[^}]{0,160}?(?:Label|Text)\(\s*"([^"]+)"/gs,
  /NavigationBarItem\s*\([^)]{0,400}?Text\(\s*(?:text\s*=\s*)?"([^"]+)"/gs,
];
const routeRe = [
  /GoRoute\s*\(\s*(?:name:[^,]+,\s*)?path:\s*['"]([^'"]+)['"]/g,
  /['"](\/[a-zA-Z0-9_\-/:]{1,40})['"]\s*:\s*\(?\s*(?:context|_)\s*\)?\s*=>/g,
  /<(?:Stack|Drawer|RootStack|AppStack)\.Screen[^>]*?name=["']([^"']+)["']/g,
  /composable\(\s*(?:route\s*=\s*)?"([^"]+)"/g,
  /<fragment[^>]*android:label="([^"@][^"]*)"/g,
];
for (const [f, s] of src) {
  for (const re of tabRe) for (const m of s.matchAll(re)) tabs.push({ label: m[1], file: rel(f) });
  for (const re of routeRe) for (const m of s.matchAll(re)) routes.push({ route: m[1], file: rel(f) });
}
// Which screen each route opens, the routes inside a navigation shell (usually the tabs), and where the app starts.
const routeScreens = [], shellRoutes = [];
let initialRoute = null;
// Skip page wrappers (NoTransitionPage, MaterialPage...) to reach the real screen.
const firstScreen = (text) => [...text.matchAll(/\b([A-Z]\w+(?:Screen|Page|View))\s*\(/g)].map((m) => m[1])
  .find((n) => !/^(NoTransition|Material|Cupertino|Custom\w*|Fade\w*|Slide\w*|Modal\w*)?Page$|TransitionPage$/.test(n)) ?? null;
for (const [f, s] of src) {
  initialRoute ??= s.match(/initial(?:Location|Route)\s*:\s*['"]([^'"]+)['"]/)?.[1] ?? s.match(/initialRouteName\s*[:=]\s*["']([^"']+)["']/)?.[1] ?? s.match(/startDestination\s*=\s*"([^"]+)"/)?.[1] ?? null;
  for (const m of s.matchAll(/GoRoute\s*\(\s*(?:name:[^,]+,\s*)?path:\s*['"]([^'"]+)['"]/g)) {
    routeScreens.push({ route: m[1], screen: firstScreen(s.slice(m.index, m.index + 500)), file: rel(f) });
  }
  for (const m of s.matchAll(/<\w+\.Screen[^>]*?name=["']([^"']+)["'][^>]*?component=\{(\w+)\}/g)) routeScreens.push({ route: m[1], screen: m[2], file: rel(f) });
  for (const m of s.matchAll(/composable\(\s*(?:route\s*=\s*)?"([^"]+)"[^{]*\{\s*(?:\w+\s*->\s*)?(\w+)\s*\(/g)) routeScreens.push({ route: m[1], screen: m[2], file: rel(f) });
  // Everything declared inside a shell shares the app's main navigation chrome.
  for (const m of s.matchAll(/(?:StatefulShellRoute(?:\.indexedStack)?|ShellRoute)\s*\(/g)) {
    let depth = 0, end = m.index;
    for (let i = m.index + m[0].length - 1; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')' && --depth === 0) { end = i; break; }
    }
    for (const r of s.slice(m.index, end).matchAll(/GoRoute\s*\(\s*(?:name:[^,]+,\s*)?path:\s*['"](\/[^'"/:]*)['"]/g)) shellRoutes.push(r[1]);
  }
}

// expo-router / Next-style file routes
for (const base of ['app', 'src/app']) {
  if (framework !== 'react-native' || !has(base)) continue;
  for (const f of walk(path.join(project, base), (p) => /\.(tsx|jsx)$/.test(p) && !/_layout/.test(p))) routes.push({ route: '/' + path.relative(path.join(project, base), f).replace(/\.(tsx|jsx)$/, '').replace(/\/index$/, ''), file: rel(f) });
}

// ---- Screens, ranked by how much of the app points at them ------------------------------
const screenRe = [
  /class\s+(\w+(?:Screen|Page|View))\s+extends\s+\w*(?:Widget|State|Consumer\w*|Hook\w*)/g,
  /struct\s+(\w+(?:View|Screen))\s*:\s*View/g,
  /class\s+(\w+(?:Activity|Fragment))\s*[:(]/g,
  /@Composable\s+(?:internal\s+|private\s+)?fun\s+(\w+Screen)\s*\(/g,
  /(?:export\s+default\s+function|export\s+function|const)\s+(\w+Screen)\b/g,
];
const screens = new Map();
for (const [f, s] of src) {
  for (const re of screenRe) for (const m of s.matchAll(re)) {
    if (/^_|Preview$|Test/.test(m[1])) continue;
    if (!screens.has(m[1])) screens.set(m[1], { name: m[1], file: rel(f), lines: s.split('\n').length, referencedBy: 0 });
  }
}
const all = [...src.entries()];
for (const sc of screens.values()) {
  const re = new RegExp(`\\b${sc.name}\\b`);
  sc.referencedBy = all.filter(([f, s]) => rel(f) !== sc.file && re.test(s)).length;
}
const tabText = tabs.map((t) => t.label.toLowerCase().replace(/\s+/g, ''));
const routeText = routes.map((r) => r.route.toLowerCase());
for (const sc of screens.values()) {
  const stem = sc.name.replace(/(Screen|Page|View|Activity|Fragment)$/, '').toLowerCase();
  sc.isTab = tabText.some((t) => t && (t === stem || stem.startsWith(t) || t.startsWith(stem))) || undefined;
  sc.hasRoute = routeText.some((r) => r.replace(/[^a-z]/g, '').includes(stem)) || undefined;
  sc.kind = /login|signin|signup|register|auth|onboard|splash|welcome|forgot|reset|verify|otp/.test(stem) ? 'entry'
    : /setting|profile|account|about|legal|privacy|terms|help|support|notification|language|paywall|subscription|billing|debug/.test(stem) ? 'supporting' : 'feature';
  const route = routeScreens.find((r) => r.screen === sc.name)?.route;
  sc.route = route;
  sc.isStart = (route != null && route === initialRoute) || undefined;
  sc.inShell = (route != null && shellRoutes.includes(route)) || undefined;
  // Where the app starts and what sits in its main navigation is the app saying "this matters".
  // Code size and inbound references show where the work went.
  sc.score = Math.round((sc.isStart ? 45 : 0) + (sc.isTab ? 35 : 0) + (sc.inShell ? 12 : 0) + (sc.hasRoute ? 6 : 0)
    + Math.min(40, Math.sqrt(sc.lines) * 0.9) + Math.min(20, sc.referencedBy * 3)
    - (sc.kind === 'entry' ? 70 : sc.kind === 'supporting' ? 40 : 0));
}

// ---- Feature folders ---------------------------------------------------------------
const featureDirs = [];
for (const base of ['lib/features', 'lib/src/features', 'lib/screens', 'lib/pages', 'lib/modules', 'src/features', 'src/screens', 'src/modules', 'app/src/main/java', 'Features', 'Sources/Features']) {
  const dir = path.join(project, base);
  if (!fs.existsSync(dir)) continue;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || SKIP.has(e.name)) continue;
    const fs_ = walk(path.join(dir, e.name), (p) => CODE.test(p));
    if (fs_.length) featureDirs.push({ feature: e.name, path: `${base}/${e.name}`, files: fs_.length, lines: fs_.reduce((n, f) => n + (src.get(f) ?? read(f)).split('\n').length, 0) });
  }
}
featureDirs.sort((a, b) => b.lines - a.lines);

// ---- Primary actions: what the app asks the user to do ------------------------------
const actions = new Map();
const actionRe = [
  /(?:FilledButton|ElevatedButton|FloatingActionButton|CupertinoButton)(?:\.\w+)?\s*\([^;]{0,260}?Text\(\s*['"]([A-Z][^'"\n$]{2,26})['"]/gs,
  /<Button[^>]*?title=["']([A-Z][^"']{2,26})["']/g,
  /Button\(\s*"([A-Z][^"]{2,26})"/g,
  /Button\s*\([^)]{0,200}?\)\s*\{\s*Text\(\s*(?:text\s*=\s*)?"([A-Z][^"]{2,26})"/gs,
];
for (const [, s] of src) for (const re of actionRe) for (const m of s.matchAll(re)) actions.set(m[1], (actions.get(m[1]) || 0) + 1);
const generic = /^(ok|okay|cancel|save|done|next|back|close|retry|continue|submit|yes|no|delete|edit|confirm|skip|sign in|log in|sign up|log out|sign out|try again|got it|apply|reset|send|update|remove|add)$/i;

// ---- Capabilities the app asks the OS for ---------------------------------------------
const permissions = [];
for (const f of walk(project, (p) => /Info\.plist$/.test(p) && !/Tests|Pods/.test(p)).slice(0, 4)) {
  for (const m of read(f).matchAll(/<key>NS(\w+?)UsageDescription<\/key>\s*<string>([^<]*)</g)) permissions.push({ platform: 'ios', what: m[1], why: m[2].slice(0, 140) });
}
for (const f of walk(project, (p) => /src[\\/]main[\\/]AndroidManifest\.xml$/.test(p)).slice(0, 2)) {
  for (const m of read(f).matchAll(/uses-permission[^>]*android:name="android\.permission\.(\w+)"/g)) permissions.push({ platform: 'android', what: m[1] });
}

// ---- Reach: languages, tablets, monetisation ----------------------------------------
const locales = uniq([
  ...walk(project, (p) => /\.arb$/.test(p)).map((f) => path.basename(f, '.arb').replace(/^(app|intl)_/, '')),
  ...walk(project, (p) => /\.lproj[\\/]/.test(p) && !/Base\.lproj/.test(p)).map((f) => f.match(/([\w-]+)\.lproj/)[1]),
  ...walk(project, (p) => /res[\\/]values-[a-z]{2}(-r[A-Z]{2})?[\\/]strings\.xml$/.test(p)).map((f) => f.match(/values-([a-zA-Z-]+)/)[1]),
  ...walk(project, (p) => /(locales|i18n|translations)[\\/][a-z]{2}(-[A-Z]{2})?(\.json|[\\/])/.test(p)).map((f) => f.match(/(?:locales|i18n|translations)[\\/]([a-zA-Z-]+)/)[1]),
]).filter((l) => /^[a-z]{2}([-_][A-Za-z]{2,4})?$/.test(l)).slice(0, 30);
const pbx = walk(project, (p) => p.endsWith('project.pbxproj') && !/Pods/.test(p)).map(read).join('\n');
const blob = [...src.values()].join('\n');
const count = (re) => (blob.match(re) || []).length;

const ranked = [...screens.values()].sort((a, b) => b.score - a.score);
console.log(JSON.stringify({
  project, framework,
  platforms: { ios: has('ios') || framework === 'ios', android: has('android') || framework === 'android', ipad: /TARGETED_DEVICE_FAMILY = "?1,2/.test(pbx) },
  about, existingListing: listing,
  startsAt: initialRoute ? { route: initialRoute, screen: routeScreens.find((r) => r.route === initialRoute)?.screen ?? null } : null,
  tabsInOrder: uniq(tabs.map((t) => t.label)).slice(0, 12),
  tabsNote: tabs.length ? undefined : 'No literal tab labels found (labels are probably localised or the tab bar is custom). Read the file that builds the main navigation; mainNavigationRoutes lists what sits inside the navigation shell.',
  mainNavigationRoutes: uniq(shellRoutes).map((r) => ({ route: r, screen: routeScreens.find((x) => x.route === r)?.screen ?? null })).slice(0, 30),
  tabFiles: uniq(tabs.map((t) => t.file)).slice(0, 5),
  routes: uniq(routes.map((r) => r.route)).slice(0, 60),
  featureFoldersByCodeSize: featureDirs.slice(0, 20),
  screensRanked: ranked.filter((s) => s.kind === 'feature').slice(0, 25),
  entryAndSupportingScreens: ranked.filter((s) => s.kind !== 'feature').map((s) => s.name).slice(0, 30),
  primaryActionsNote: actions.size ? undefined : 'No literal button labels found (probably localised). Read the top screens for their main button.',
  primaryActions: [...actions].filter(([l]) => !generic.test(l)).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([label, n]) => ({ label, uses: n })),
  permissions,
  locales,
  signals: {
    darkMode: count(/ThemeMode\.dark|darkTheme|useColorScheme|\.preferredColorScheme|isSystemInDarkTheme|Brightness\.dark/g) > 0,
    paidFeatures: count(/paywall|in_app_purchase|RevenueCat|StoreKit|BillingClient|isPremium|isPro\b/gi),
    offline: count(/offline|sqflite|hive|realm|room|CoreData|WatermelonDB|drift/gi) > 3,
    notifications: count(/firebase_messaging|UNUserNotificationCenter|NotificationManager|expo-notifications|local_notifications/g) > 0,
    maps: count(/google_maps|MapKit|mapbox|react-native-maps|GoogleMap\(/gi) > 0,
    camera: count(/image_picker|camera|AVCapture|CameraX|expo-camera|mobile_scanner/gi) > 3,
  },
  note: 'Ranking is evidence, not a verdict. Open the top screens and the tab host file before choosing what to capture.',
}, null, 2));
