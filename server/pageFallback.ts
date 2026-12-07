import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { isPagePath, normalizePagePath } from '../src/pagePaths';

function notFoundPage(readIndex: (url: string) => Promise<string>): Connect.NextHandleFunction {
  return (request, response, next) => {
    const url = request.url ?? '/';
    const path = normalizePagePath(url.split('?')[0]);
    const acceptsHtml = request.headers.accept?.includes('text/html');
    const documentRequest = acceptsHtml || ((!request.headers.accept || request.headers.accept === '*/*')
      && !request.headers['sec-fetch-dest'] && !path.includes('.') && !path.startsWith('/@'));
    if ((request.method !== 'GET' && request.method !== 'HEAD') || !documentRequest
      || path.startsWith('/api/') || isPagePath(path)) return next();

    void readIndex(url).then((html) => {
      response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : html);
    }).catch(next);
  };
}

export function pageFallback(): Plugin {
  return {
    name: 'oshinarabe-page-fallback',
    configureServer(server) {
      const index = resolve(server.config.root, 'index.html');
      server.middlewares.use(notFoundPage(async (url) =>
        server.transformIndexHtml('/index.html', await readFile(index, 'utf8'), url),
      ));
    },
    configurePreviewServer(server) {
      const index = resolve(server.config.root, server.config.build.outDir, 'index.html');
      server.middlewares.use(notFoundPage(() => readFile(index, 'utf8')));
    },
  };
}
