import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const routes = new Map([
  ['/', ['theme-preview.html', 'text/html']],
  ['/theme-preview.html', ['theme-preview.html', 'text/html']],
  ['/styles/tokens.css', ['styles/tokens.css', 'text/css']],
  ['/styles/styles.css', ['styles/styles.css', 'text/css']],
  ['/styles/specimen.css', ['styles/specimen.css', 'text/css']],
]);
const port = Number(process.env.PORT || 4173);
const server = createServer(async (request, response) => {
  const route = routes.get(new URL(request.url, 'http://localhost').pathname);
  if (!route || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(`../${route[0]}`, import.meta.url));
    response.writeHead(200, {
      'Content-Type': `${route[1]}; charset=utf-8`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(500);
    response.end('Preview file unavailable; run npm run tokens:build first.');
  }
});
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Theme specimen: http://127.0.0.1:${server.address().port}/theme-preview.html`);
  console.log('Static token demonstration only; this is not a connected EDS/DA site.');
});
