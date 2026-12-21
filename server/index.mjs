import 'dotenv/config';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { createAuthMiddleware } from './auth.mjs';

const root = resolve('dist');
const auth = createAuthMiddleware(process.env);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
createServer((req, res) => {
  auth(req, res, () => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    let path;
    try { path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); }
    catch { res.writeHead(400); res.end(); return; }
    if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    if (!existsSync(path) || !statSync(path).isFile()) path = resolve(root, 'index.html');
    if (!existsSync(path)) { res.writeHead(503); res.end('Run npm run build first.'); return; }
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') res.end(); else createReadStream(path).pipe(res);
  }).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('KIA dashboard listening on port ' + (process.env.PORT || 3000)));
