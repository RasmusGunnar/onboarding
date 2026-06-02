import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const directory = path.resolve(process.argv[2] ?? '.');
const port = Number(process.argv[3] ?? 5173);

const parseEnvFile = async () => {
  const envPath = path.join(process.cwd(), '.env');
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

const contentTypes = new Map([
  ['.css', 'text/css'],
  ['.html', 'text/html'],
  ['.js', 'text/javascript'],
  ['.json', 'application/json'],
]);

createServer(async (request, response) => {
  const urlPath = new URL(request.url ?? '/', `http://localhost:${port}`).pathname;
  if (urlPath === '/env.js') {
    response.setHeader('Content-Type', 'text/javascript');
    response.end(`window.__ONBOARDING_ENV__ = ${JSON.stringify(publicEnv, null, 2)};\n`);
    return;
  }

  const filePath = path.join(directory, urlPath === '/' ? 'index.html' : urlPath);

  try {
    const body = await readFile(filePath);
    response.setHeader('Content-Type', contentTypes.get(path.extname(filePath)) ?? 'text/plain');
    response.end(body);
  } catch {
    response.statusCode = 404;
    response.end('Not found');
  }
}).listen(port, () => {
  console.log(`Serving ${directory} at http://localhost:${port}`);
});
