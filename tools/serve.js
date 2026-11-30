// Local dev server that behaves like Netlify for this site:
//   existing file  -> 200
//   "/"            -> index.html (200)
//   anything else  -> 404.html with a real 404 status
// Usage: node tools/serve.js [port]      (default 8888)
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2]) || 8888;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

http.createServer((req, res) => {
  let rel = new URL(req.url, 'http://x').pathname;
  try { rel = decodeURIComponent(rel); } catch (_) { /* malformed escape: treat as a missing path */ }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(root, rel);
  const inside = file.startsWith(root + path.sep);
  const found = inside && fs.existsSync(file) && fs.statSync(file).isFile();
  const target = found ? file : path.join(root, '404.html');
  res.writeHead(found ? 200 : 404, { 'Content-Type': types[path.extname(target)] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}).listen(port, () => console.log(`http://localhost:${port}  (missing paths return 404.html with status 404)`));
