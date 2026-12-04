// Dev server: rebuilds on request, serves the single-file page at /.
import * as esbuild from 'esbuild';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOADERS, css } from './build.mjs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 5173);
const ctx = await esbuild.context({ entryPoints: [resolve(ROOT, 'src/main.js')], bundle: true, format: 'iife', write: false,
  sourcemap: 'inline', loader: LOADERS, define: { __LITE__: 'false', __BUILD__: '"dev"' } });
http.createServer(async (req, res) => {
  try {
    const r = await ctx.rebuild();
    const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const html = readFileSync(resolve(ROOT, 'src/index.html'), 'utf8').replace('/*__CSS__*/', () => css()).replace('/*__JS__*/', () => js);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(html);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(PORT, () => console.log(`dev: http://localhost:${PORT}/`));
