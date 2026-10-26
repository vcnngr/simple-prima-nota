// Server statico per lo smoke A1: serve una build di web/ come la serve l'app
// (ogni percorso senza estensione -> index.html), senza nginx ne' proxy /api.
//   node a1-statico.mjs <cartella> <porta>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const [dir, porta] = process.argv.slice(2);
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png' };
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = extname(p) ? join(dir, p) : join(dir, 'index.html');
  try {
    const b = await readFile(file);
    res.writeHead(200, { 'Content-Type': TIPI[extname(file)] || 'application/octet-stream' });
    res.end(b);
  } catch {
    res.writeHead(404); res.end('non trovato');
  }
}).listen(Number(porta), '127.0.0.1');
