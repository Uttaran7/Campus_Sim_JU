#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) {
      await copyDir(s, d);
    } else if (e.isFile()) {
      await fs.copyFile(s, d);
    }
  }
}

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  // 1. Copy runtime source modules, assets, and baked data pack
  await copyDir(path.join(ROOT, 'src'), path.join(DIST, 'src'));
  await copyDir(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));
  await copyDir(path.join(ROOT, 'data', 'pack'), path.join(DIST, 'data', 'pack'));
  await fs.mkdir(path.join(DIST, 'data'), { recursive: true });
  await fs.copyFile(path.join(ROOT, 'data', 'styles_main.json'), path.join(DIST, 'data', 'styles_main.json'));

  // 2. Vendor minified Three.js ESM module for zero-bundler Cloudflare Pages hosting
  const threeDestDir = path.join(DIST, 'vendor', 'three');
  await fs.mkdir(threeDestDir, { recursive: true });
  await fs.copyFile(
    path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.min.js'),
    path.join(threeDestDir, 'three.module.min.js')
  );

  // 3. Rewrite importmap in dist/index.html to point to /vendor/three/
  const indexHtml = await fs.readFile(path.join(ROOT, 'index.html'), 'utf8');
  const distHtml = indexHtml
    .replace(
      '"three": "/node_modules/three/build/three.module.js"',
      '"three": "/vendor/three/three.module.min.js"'
    )
    .replace(
      '"three/addons/": "/node_modules/three/examples/jsm/"',
      '"three/addons/": "/vendor/three/"'
    );
  await fs.writeFile(path.join(DIST, 'index.html'), distHtml, 'utf8');

  // 4. Cloudflare Pages caching & content-type headers
  const headers = [
    '/vendor/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/data/pack/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/data/pack/*/*.gz',
    '  Content-Type: application/octet-stream',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=604800',
    '',
    '/*',
    '  X-Content-Type-Options: nosniff',
    '',
  ].join('\n');
  await fs.writeFile(path.join(DIST, '_headers'), headers, 'utf8');

  console.log('Built Cloudflare Pages bundle at dist/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
