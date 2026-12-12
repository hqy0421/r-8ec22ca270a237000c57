import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css;charset=utf-8',
  '.mjs': 'text/javascript;charset=utf-8',
  '.json': 'application/json;charset=utf-8',
};

function localFile(base, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
  const permitted = /^(index\.html|styles\.css|startup-manifest\.json|(?:src|lab|samples)\/[a-zA-Z0-9_./-]+)$/.test(relative);
  const file = resolve(base, relative);
  return permitted && file.startsWith(base + sep) && types[extname(file)] ? file : null;
}

export async function serveLocal({ output = 'dist', port = 0 } = {}) {
  const base = resolve(project, output);
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const file = localFile(base, url.pathname);
    if (!file || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const content = await readFile(file);
      response.writeHead(200, {
        'Content-Type': types[extname(file)],
        'Content-Length': content.byteLength,
        'Cache-Control': 'no-store',
      });
      if (request.method === 'HEAD') response.end();
      else response.end(content);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', accept);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((accept, reject) => server.close(error => error ? reject(error) : accept())),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = process.argv.slice(2);
  const source = option.includes('--source');
  const portIndex = option.indexOf('--port');
  const value = portIndex === -1 ? 4174 : Number(option[portIndex + 1]);
  if (!Number.isInteger(value) || value < 0 || value > 65535) throw new Error('端口必须为 0 至 65535');
  const site = await serveLocal({ port: value, output: source ? '.' : 'dist' });
  process.stdout.write(`ModuleInitLab listening at ${site.url}\n`);
}
