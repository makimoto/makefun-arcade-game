// Local development server for the game (Node 22, standard library only).
// Serves game/ with path-traversal protection: decoded paths may not contain
// backslashes, NULs or .. segments, and the resolved real path must stay
// under the game root.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';

const root = await realpath(join(import.meta.dirname, 'game'));
const option = process.argv.indexOf('--port');
const port = option === -1 ? 8080 : Number(process.argv[option + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Use --port with a port from 1 to 65535.');
}

const MIME = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
]);

createServer(async (request, response) => {
  const send = (status, body) => {
    response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(request.method === 'HEAD' ? undefined : body);
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return send(405, 'Method not allowed');
  }
  let path;
  try {
    path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  } catch {
    return send(400, 'Invalid URL encoding');
  }
  if (!path.startsWith('/') || path.includes('\\') || path.includes('\0') ||
      path.split('/').some(segment => segment === '..')) return send(403, 'Forbidden');

  try {
    const file = await realpath(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(root + sep)) return send(403, 'Forbidden');
    const contents = await readFile(file);
    response.writeHead(200, {
      'Content-Type': MIME.get(extname(file)) ?? 'application/octet-stream',
      'Content-Length': contents.byteLength,
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : contents);
  } catch (error) {
    const code = error.code;
    if (code === 'ENOENT' || code === 'EISDIR' || code === 'ENOTDIR') return send(404, 'Not found');
    return send(500, 'Unable to read file');
  }
}).on('error', error => {
  console.error(error.message);
  process.exitCode = 1;
}).listen(port, () => console.log(`Neon Drift Vault running at http://localhost:${port}`));
