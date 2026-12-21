const fs = require('fs');
const path = require('path');

const HOST = 'acfun233333-boop.github.io';
const KEY = 'f4c8a9e2b7d14036958e2a1c6f3b0d94';

function buildPayload(sitemapPath = path.join(__dirname, '..', 'sitemap.xml')) {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const urlList = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  return { host: HOST, key: KEY, keyLocation: `https://${HOST}/blox-fruits-trade-calculator/${KEY}.txt`, urlList };
}

if (require.main === module) {
  const payload = buildPayload();
  if (process.argv.includes('--dry-run')) console.log(JSON.stringify(payload, null, 2));
  else fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(payload) }).then((r) => console.log('IndexNow HTTP', r.status));
}

module.exports = { buildPayload };
