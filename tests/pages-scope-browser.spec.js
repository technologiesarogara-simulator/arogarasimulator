'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..', 'dist');
const prefix = '/arogarasimulator/';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
(async () => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith(prefix)) { res.writeHead(404); return res.end(); }
    const rel = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html';
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, bytes) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'}); res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH,headless:true});
    const page = await browser.newPage();
    const origin = 'http://127.0.0.1:' + server.address().port;
    const response = await page.goto(origin + prefix, {waitUntil:'load'});
    if (!response.ok()) throw Error('Pages home did not load');
    const result = await page.evaluate(async () => {
      const manifest = await (await fetch('manifest.json')).json();
      const reg = await navigator.serviceWorker.ready;
      const cache = await caches.open('arogara-v158-scoped-shell');
      const paths = (await cache.keys()).map(r => new URL(r.url).pathname);
      return {scope:new URL(reg.scope).pathname,start:new URL(manifest.start_url, location.href).pathname,paths};
    });
    if (result.scope !== prefix || result.start !== prefix || !result.paths.includes(prefix+'index.html')) throw Error('Wrong Pages PWA scope or shell: '+JSON.stringify(result));
    const app = await page.request.get(origin + prefix + 'app.js');
    if (!app.ok()) throw Error('Pages app.js did not load');
    console.log('PASS built site and PWA shell load under the GitHub Pages project path');
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
