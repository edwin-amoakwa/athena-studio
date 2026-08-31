import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, extname, join, normalize, resolve } from 'node:path';

const widgetRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stub = process.argv.includes('--stub');
// 4200 is athena-studio's ng serve and 4300 is astra-app's; stay out of both.
const port = 4301;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split('?')[0]));
  if (clean.includes('..')) return null;
  // Bundles are built into the Angular app's public/ folder, one level up from widget/.
  if (clean.startsWith('/widget/')) return join(widgetRoot, '..', 'public', clean);
  return join(widgetRoot, 'demo', clean === '/' ? '/index.html' : clean);
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const server = createServer(async (request, response) => {
  if (stub && request.method === 'POST' && request.url?.endsWith('/ask')) {
    const body = await readBody(request);
    const question = String(body.question ?? '');
    setTimeout(() => {
      if (/error/i.test(question)) {
        response.writeHead(500, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'stubbed failure' }));
        return;
      }
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ answer: `Stubbed answer for: ${question}` }));
    }, 600);
    return;
  }

  const file = resolveFile(request.url ?? '/');
  if (!file) {
    response.writeHead(400).end('Bad request');
    return;
  }

  try {
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(content);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

server.listen(port, () => {
  console.log(`[athena-widget] demo on http://localhost:${port}${stub ? ' (stubbed /ask)' : ''}`);
});
