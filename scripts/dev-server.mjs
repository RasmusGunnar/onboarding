import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const directory = path.resolve(process.argv[2] ?? '.');
const port = Number(process.argv[3] ?? 5173);
const contentTypes = new Map([
  ['.css', 'text/css'],
  ['.html', 'text/html'],
  ['.js', 'text/javascript'],
  ['.json', 'application/json'],
]);

createServer(async (request, response) => {
  const urlPath = new URL(request.url ?? '/', `http://localhost:${port}`).pathname;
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
