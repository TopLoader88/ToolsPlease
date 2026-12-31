import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export async function prepareOffline(directory, basePath = '') {
  if (basePath && !/^\/(?:[A-Za-z0-9_-]+\/?)*$/.test(basePath)) throw new Error('Invalid offline web base path.');
  const scope = basePath ? `${basePath.replace(/\/$/, '')}/` : '/';
  const htmlPath = join(directory, 'index.html');
  let html = await readFile(htmlPath, 'utf8');
  if (!html.includes('</head>')) throw new Error('Web export is missing its HTML head.');
  const icon = await readFile(new URL('../assets/tip-icon.png', import.meta.url));
  for (const size of [192, 512]) {
    await sharp(icon).resize(size, size).png().toFile(join(directory, `offline-icon-${size}.png`));
  }
  await writeFile(join(directory, 'manifest.webmanifest'), JSON.stringify({
    id: scope, name: 'Tools, Please', short_name: 'Tools, Please',
    description: 'Tip, hours and currency calculators with device-local saved weeks.',
    start_url: scope, scope, display: 'standalone', background_color: '#FFFFFF', theme_color: '#146D4D',
    icons: [192, 512].map(size => ({ src: `offline-icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })),
  }, null, 2));
  if (!html.includes('name="tools-please-offline"')) {
    html = html.replace('</head>', `<meta name="tools-please-offline" content="${scope}">
<link rel="manifest" href="${scope}manifest.webmanifest">
<link rel="apple-touch-icon" href="${scope}offline-icon-192.png">
<style>:is(button,a,input,select,[role="button"],[role="tab"],[role="radio"],[role="switch"]):focus-visible{outline:3px solid white!important;outline-offset:1px;box-shadow:0 0 0 5px #205FA8!important}</style>
</head>`);
  }
  await writeFile(htmlPath, html);
  const files = [];
  async function walk(relative = '') {
    for (const entry of await readdir(join(directory, relative), { withFileTypes: true })) {
      const path = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && path !== 'sw.js' && /\.(?:html|js|ttf|otf|woff2?|png|ico|webmanifest)$/.test(path)) files.push(path);
    }
  }
  await walk();
  files.sort();
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(await readFile(join(directory, file)));
  const worker = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8');
  hash.update(worker);
  await writeFile(join(directory, 'sw.js'),
    `const BUILD_ID = ${JSON.stringify(hash.digest('hex'))};\nconst APP_FILES = ${JSON.stringify(files)};\n${worker}`);
  console.log(`Offline web prepared for ${scope} (${files.length} files).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareOffline(resolve(process.argv[2] ?? 'dist'), process.env.WEB_BASE_PATH ?? '');
}
