#!/usr/bin/env node
// Safe temporary code changes for a capture run. The original of every file is kept and put
// back exactly, so nothing made for the screenshots can end up shipped.
//
//   node temp.mjs save <file> [file...] [--project <app>] [--why "hide ads"]   BEFORE editing a file
//   node temp.mjs status   [--project <app>]                                   what is still changed
//   node temp.mjs diff     [--project <app>]                                   what the changes are
//   node temp.mjs restore  [--project <app>]                                   put every original back
//
// `save` on a path that does not exist yet records it as new; `restore` then deletes it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = {};
const files = [];
for (let i = 1; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { opt[argv[i].slice(2)] = argv[i + 1]; i++; } else files.push(argv[i]);
}
const project = path.resolve(opt.project || '.');
const store = path.join(project, 'app-screenshots', '.temp-changes');
const manifestFile = path.join(store, 'manifest.json');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const load = () => (fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { started: new Date().toISOString(), files: [] });
const write = (m) => { fs.mkdirSync(store, { recursive: true }); fs.writeFileSync(manifestFile, JSON.stringify(m, null, 2)); };

if (cmd === 'save') {
  if (!files.length) { console.error('usage: temp.mjs save <file> [file...]'); process.exit(2); }
  const m = load();
  for (const f of files) {
    const abs = path.resolve(project, f), rel = path.relative(project, abs);
    if (rel.startsWith('..')) { console.error(`refused: ${f} is outside the project`); process.exit(2); }
    // The same file under another spelling (a different case on a case-insensitive disk, a symlink)
    // must not get a second entry, or its "original" would be the already edited file.
    const real = (q) => { try { return fs.realpathSync.native(q); } catch { return path.resolve(q); } };
    if (m.files.some((x) => x.path === rel || real(path.join(project, x.path)) === real(abs))) { console.log(`already saved  ${rel}`); continue; }
    const existed = fs.existsSync(abs);
    const entry = { path: rel, existed, why: opt.why || '', savedAt: new Date().toISOString() };
    if (existed) {
      entry.sha = sha(abs);
      entry.mode = fs.statSync(abs).mode;
      entry.backup = `${m.files.length}-${path.basename(rel)}`;
      fs.mkdirSync(store, { recursive: true });
      fs.copyFileSync(abs, path.join(store, entry.backup));
    }
    m.files.push(entry);
    console.log(`saved  ${rel}${existed ? '' : '  (new file, will be removed on restore)'}`);
  }
  write(m);
  // Keep the backups out of version control without touching the project's own .gitignore.
  fs.writeFileSync(path.join(store, '.gitignore'), '*\n');
  console.log('Edit the file(s) now. When capturing is finished run:  temp.mjs restore');
} else if (cmd === 'status' || cmd === 'diff') {
  const m = load();
  if (!m.files.length) { console.log('clean: no temporary changes are pending'); process.exit(0); }
  console.log(`${m.files.length} file(s) changed for capturing since ${m.started}:`);
  for (const e of m.files) {
    const abs = path.join(project, e.path);
    const state = !e.existed ? (fs.existsSync(abs) ? 'new file' : 'new file (not created)') : !fs.existsSync(abs) ? 'DELETED' : sha(abs) === e.sha ? 'saved, not edited yet' : 'edited';
    console.log(`  ${state.padEnd(22)} ${e.path}${e.why ? `   - ${e.why}` : ''}`);
    if (cmd === 'diff' && e.existed && fs.existsSync(abs)) {
      try { execFileSync('diff', ['-u', path.join(store, e.backup), abs], { stdio: 'inherit' }); } catch { /* diff exits 1 when files differ */ }
    }
  }
  process.exit(cmd === 'status' ? 3 : 0); // non-zero status so scripts can tell changes are pending
} else if (cmd === 'restore') {
  const m = load();
  if (!m.files.length) { console.log('clean: nothing to restore'); process.exit(0); }
  let bad = 0;
  for (const e of m.files) {
    const abs = path.join(project, e.path);
    if (!e.existed) { fs.rmSync(abs, { recursive: true, force: true }); console.log(`removed   ${e.path}`); continue; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.copyFileSync(path.join(store, e.backup), abs);
    fs.chmodSync(abs, e.mode);
    if (sha(abs) !== e.sha) { bad++; console.log(`MISMATCH  ${e.path}`); } else console.log(`restored  ${e.path}`);
  }
  if (bad) { console.error(`${bad} file(s) did not restore exactly. Backups kept in ${store}`); process.exit(1); }
  fs.rmSync(store, { recursive: true, force: true });
  console.log('All originals are back. Temporary changes: none.');
} else {
  console.log('usage: temp.mjs save <file...> | status | diff | restore   [--project <app>]');
  process.exit(cmd ? 2 : 0);
}
