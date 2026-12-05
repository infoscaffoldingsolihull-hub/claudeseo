// Builds ONE self-contained HTML per variant (runs from file://, no network).
//   dist/PSO_Future_Forecourt_V2.html       full build
//   dist/PSO_Future_Forecourt_V2_Lite.html  Lite: lower default tier, procedural only
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LOADERS = { '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.woff2': 'dataurl', '.json': 'json', '.glsl': 'text', '.svg': 'text' };

export function css() {
  const dir = resolve(ROOT, 'src/styles');
  return readdirSync(dir).filter((f) => f.endsWith('.css')).sort().map((f) => readFileSync(resolve(dir, f), 'utf8')).join('\n');
}

// STUB=vehicles,people builds with those installers replaced by no-ops (to test while an area is mid-work).
const STUBS = (process.env.STUB || '').split(',').filter(Boolean);
const stubPlugin = {
  name: 'stub-installers',
  setup(b) {
    if (!STUBS.length) return;
    const re = new RegExp(`^\\./(?:world/|)(?:${STUBS.join('|')})(?:/index)?\\.js$`);
    b.onResolve({ filter: re }, (a) => (a.importer.endsWith('install.js') ? { path: a.path, namespace: 'stub' } : null));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: ['Forecourt', 'Buildings', 'Shaheen', 'EVHub', 'Flora', 'Park', 'Traffic', 'People', 'Digital', 'Vehicles', 'Audio', 'Exhibit'].map((n) => `export const install${n} = async () => ({});`).join('\n'), loader: 'js' }));
  },
};
// the texture worker is bundled on its own and inlined as a string (one offline HTML, no extra files)
let texWorker = null;
async function workerSource() {
  if (texWorker) return texWorker;
  const r = await esbuild.build({ entryPoints: [resolve(ROOT, 'src/engine/texworker.js')], bundle: true, format: 'iife', minify: true, write: false,
    target: ['chrome100', 'firefox110', 'safari16'], legalComments: 'none', logLevel: 'warning' });
  return (texWorker = r.outputFiles[0].text);
}
async function variant(lite) {
  const res = await esbuild.build({ plugins: [stubPlugin],
    entryPoints: [resolve(ROOT, 'src/main.js')], bundle: true, format: 'iife', minify: true, write: false,
    target: ['chrome100', 'firefox110', 'safari16'], loader: LOADERS, legalComments: 'none',
    define: { __TEXWORKER__: JSON.stringify(await workerSource()), __LITE__: String(lite), __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
    logLevel: 'warning',
  });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = readFileSync(resolve(ROOT, 'src/index.html'), 'utf8')
    .replace('/*__CSS__*/', () => css())
    .replace('/*__JS__*/', () => js);
  const name = lite ? 'PSO_Future_Forecourt_V2_Lite.html' : 'PSO_Future_Forecourt_V2.html';
  const outDir = process.env.OUTDIR || 'dist'; // OUTDIR=dist-<agent> keeps parallel builds from overwriting each other
  mkdirSync(resolve(ROOT, outDir), { recursive: true });
  const out = resolve(ROOT, outDir, name);
  writeFileSync(out, html);
  const mb = statSync(out).size / 1048576;
  const limit = lite ? 15 : 60;
  console.log(`${name}: ${mb.toFixed(2)} MB (limit ${limit} MB)`);
  if (mb > limit) { console.error('SIZE LIMIT EXCEEDED'); process.exitCode = 1; }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const only = process.argv[2];
  if (only !== 'lite') await variant(false);
  if (only !== 'full') await variant(true);
}
