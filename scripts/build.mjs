import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const basePath = process.env.VITE_BASE_PATH ?? './';

const parseEnvFile = async () => {
  const envPath = path.join(root, '.env');
  if (!existsSync(envPath)) return {};

  const contents = await readFile(envPath, 'utf8');
  return Object.fromEntries(
    contents
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const index = line.indexOf('=');
        return index === -1 ? [line, ''] : [line.slice(0, index), line.slice(index + 1)];
      }),
  );
};

const envFile = await parseEnvFile();
const publicEnv = {
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL ?? envFile.VITE_SUPABASE_URL ?? '',
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY ?? envFile.VITE_SUPABASE_ANON_KEY ?? '',
};

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(root, 'src'), path.join(dist, 'src'), { recursive: true });

const html = await readFile(path.join(root, 'index.html'), 'utf8');
const withBase = html.replaceAll('./src/', `${basePath.replace(/\/$/, '') || '.'}/src/`);
await writeFile(path.join(dist, 'index.html'), withBase);
await writeFile(path.join(dist, 'env.js'), `window.__ONBOARDING_ENV__ = ${JSON.stringify(publicEnv, null, 2)};\n`);

const distHtml = await readFile(path.join(dist, 'index.html'), 'utf8');
await writeFile(
  path.join(dist, 'index.html'),
  distHtml.replace('<script type="module"', '<script src="./env.js"></script>\n    <script type="module"'),
);

console.log('Built static GitHub Pages app to dist/');
console.log(`Base path: ${basePath}`);
