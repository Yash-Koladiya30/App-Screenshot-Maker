// Small helpers shared by the local pages: find a free port, open the browser, list LAN addresses.
import net from 'node:net';
import os from 'node:os';
import { spawn } from 'node:child_process';

export function freePort(preferred, host = '127.0.0.1') {
  const tryPort = (p) => new Promise((ok) => {
    const s = net.createServer();
    s.once('error', () => ok(null));
    s.once('listening', () => s.close(() => ok(p)));
    s.listen(p, host);
  });
  return (async () => {
    for (let p = preferred; p < preferred + 30; p++) if (await tryPort(p)) return p;
    return tryPort(0).then(() => preferred + 31);
  })();
}

/** Opens the default browser. Returns false when there is no desktop to open one on. */
export function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try {
    const p = spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true });
    p.on('error', () => {});
    p.unref();
    return true;
  } catch { return false; }
}

export const lanAddresses = () => Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
