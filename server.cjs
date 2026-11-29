const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const port = Number(process.env.SAKINA_PORT || 8080);
const files = {
  'index.html': 'text/html; charset=utf-8',
  'recitation.js': 'text/javascript; charset=utf-8',
  'reading.js': 'text/javascript; charset=utf-8',
  'playback.js': 'text/javascript; charset=utf-8',
  'sw.js': 'text/javascript; charset=utf-8',
  'manifest.webmanifest': 'application/manifest+json',
  'icon-192.png': 'image/png',
  'icon-512.png': 'image/png',
  'amiri-quran.ttf': 'font/ttf',
  'amiri-quran-OFL.txt': 'text/plain; charset=utf-8',
  'app.js': 'text/javascript; charset=utf-8',
  'style.css': 'text/css; charset=utf-8',
  'mosque.svg': 'image/svg+xml',
  'quran.json': 'application/json',
  'azkar.json': 'application/json',
  'sources.html': 'text/html; charset=utf-8'
};
const server = http.createServer((request, response) => {
  const url = request.url.split('?')[0];
  const file = url === '/' ? 'index.html' : url.slice(1);
  if (!Object.hasOwn(files, file)) {
    response.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(__dirname, 'dist', file), (error, data) => {
    if (error) { response.writeHead(500).end(); return; }
    response.writeHead(200, {'Content-Type': files[file]});
    response.end(data);
  });
});
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, '0.0.0.0', () => {
  console.log('PC: http://localhost:' + port);
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const ip of addresses) {
      if (ip.family === 'IPv4' && !ip.internal) console.log('TV: http://' + ip.address + ':' + port);
    }
  }
});
