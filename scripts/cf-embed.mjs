// Packt dist/ in einen einzigen Cloudflare-Worker (ohne Assets-Upload).
// Nötig, wenn der Upload über die Assets-API nicht geht, z. B. hinter einem Proxy, der den Authorization-Header ersetzt.
// Aufruf: node scripts/cf-embed.mjs [zielordner] [quellordner] [worker-name], danach dort npx wrangler deploy.
// Jede Datei wird als Data-Modul (ArrayBuffer) eingebunden: kein Dekodieren pro Anfrage (Gratis-Plan: 10 ms Rechenzeit).
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { createHash } from 'node:crypto';

const out = process.argv[2] ?? '.cf';
const src0 = process.argv[3] ?? 'dist';
const name = process.argv[4] ?? 'byte-ninja';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'f'), { recursive: true });
const imports = [];
const table = [];
const walk = (d) => {
  for (const n of readdirSync(d).sort()) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (TYPES[extname(n)]) {
      const i = imports.length;
      const path = '/' + relative(src0, p).split('\\').join('/');
      const fresh = path === '/index.html' || path === '/sw.js' || path.endsWith('.webmanifest');
      copyFileSync(p, join(out, 'f', `${i}.bin`));
      imports.push(`import f${i} from './f/${i}.bin';`);
      const meta = {
        t: TYPES[extname(n)],
        e: '"' + createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 16) + '"',
        c: path.startsWith('/assets/') && /-[\w-]{8}\.(js|css)$/.test(path) ? 'public, max-age=31536000, immutable' : fresh ? 'no-cache' : 'public, max-age=86400',
      };
      table.push(`  ${JSON.stringify(path)}: [f${i}, ${JSON.stringify(meta)}],`);
    }
  }
};
walk(src0);
const src = `${imports.join('\n')}
const F = {
${table.join('\n')}
};
export default {
  async fetch(req) {
    let p = new URL(req.url).pathname;
    if (p.endsWith('/')) p += 'index.html';
    let f = F[p];
    if (!f) {
      if (p.slice(p.lastIndexOf('/')).includes('.')) return new Response('Nicht gefunden', { status: 404 });
      f = F['/index.html'];
    }
    const [body, m] = f;
    const h = { 'content-type': m.t, 'cache-control': m.c, etag: m.e, 'x-content-type-options': 'nosniff' };
    if (req.headers.get('if-none-match') === m.e) return new Response(null, { status: 304, headers: h });
    return new Response(req.method === 'HEAD' ? null : body, { headers: h });
  },
};
`;
writeFileSync(join(out, 'worker.js'), src);
writeFileSync(join(out, 'wrangler.jsonc'), JSON.stringify({ name, main: 'worker.js', compatibility_date: '2025-09-01', workers_dev: true }, null, 2));
console.log(`${imports.length} Dateien in ${out}/worker.js`);
