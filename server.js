// node server.js  (Node 18+, без залежностей)
const http = require('http'), fs = require('fs'), path = require('path');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'channels.json'), 'utf8'));
const TTL = (cfg.ttlMinutes || 90) * 60000;
const L = 'а-яіїєґ';

// [назва, lat, lon, основи слів (regex)], спершу області, потім міста
const OBL = [
  ['Київщина',50.05,30.30,'київщин|київськ'],['Харківщина',49.6,36.3,'харківщин|харківськ'],
  ['Одещина',46.6,30.5,'одещин|одеськ'],['Дніпропетровщина',48.45,35.05,'дніпропетровщин|дніпропетровськ'],
  ['Запорізька обл.',47.8,35.5,'запорізьк'],['Херсонщина',46.64,32.62,'херсонщин|херсонськ'],
  ['Миколаївщина',47.0,31.99,'миколаївщин|миколаївськ'],['Сумщина',50.9,34.8,'сумщин|сумськ'],
  ['Чернігівщина',51.5,31.3,'чернігівщин|чернігівськ'],['Полтавщина',49.6,34.55,'полтавщин|полтавськ'],
  ['Черкащина',49.44,32.06,'черкащин|черкаськ'],['Кіровоградщина',48.5,32.26,'кіровоградщин|кіровоградськ'],
  ['Вінниччина',49.23,28.47,'вінниччин|вінницьк'],['Житомирщина',50.25,28.66,'житомирщин|житомирськ'],
  ['Рівненщина',50.62,26.25,'рівненщин|рівненськ'],['Волинь',50.75,25.33,'волин'],
  ['Львівщина',49.84,24.03,'львівщин|львівськ'],['Тернопільщина',49.55,25.59,'тернопільщин|тернопільськ'],
  ['Хмельниччина',49.42,26.98,'хмельниччин|хмельницьк'],['Прикарпаття',48.92,24.71,'прикарпат|івано-франківщин'],
  ['Буковина',48.29,25.94,'буковин|чернівецьк'],['Закарпаття',48.62,22.29,'закарпат'],
  ['Донеччина',48.0,37.8,'донеччин|донецьк'],['Луганщина',48.57,39.31,'луганщин|луганськ'],
];
const CITY = [
  ['Київ',50.45,30.52,'київ|києв'],['Харків',49.99,36.23,'харків|харков'],['Одеса',46.48,30.73,'одес'],
  ['Дніпро',48.46,35.05,'дніпр'],['Запоріжжя',47.84,35.14,'запоріжж|запорож'],['Львів',49.84,24.03,'львів|львов'],
  ['Миколаїв',46.97,31.99,'миколаїв|миколаєв'],['Херсон',46.64,32.62,'херсон'],['Суми',50.91,34.80,'суми|сумах|сумам|сумів|сум(?![а-яіїєґ])'],
  ['Полтава',49.59,34.55,'полтав'],['Чернігів',51.49,31.29,'чернігов|чернігів'],['Черкаси',49.44,32.06,'черкас'],
  ['Вінниця',49.23,28.47,'вінниц'],['Житомир',50.25,28.66,'житомир'],['Рівне',50.62,26.25,'рівн|ровно'],
  ['Луцьк',50.75,25.34,'луцьк'],['Тернопіль',49.55,25.59,'тернопіл'],['Хмельницький',49.42,26.98,'хмельницьк'],
  ['Івано-Франківськ',48.92,24.71,'франківськ'],['Чернівці',48.29,25.94,'чернівц'],['Ужгород',48.62,22.29,'ужгород'],
  ['Кропивницький',48.51,32.26,'кропивницьк'],['Кривий Ріг',47.91,33.39,'крив\\S* ріг|крив\\S* рог|кривор'],
  ['Краматорськ',48.72,37.55,'краматорськ'],["Слов'янськ",48.85,37.60,'слов.янськ'],['Покровськ',48.28,37.18,'покровськ'],
  ['Бердянськ',46.76,36.80,'бердянськ'],['Мелітополь',46.84,35.37,'мелітопол'],['Нікополь',47.57,34.40,'нікопол'],
  ['Павлоград',48.53,35.87,'павлоград'],['Кременчук',49.07,33.42,'кременчу'],['Біла Церква',49.80,30.12,'біл\\S* церкв'],
  ['Умань',48.75,30.22,'уман'],['Бровари',50.51,30.79,'бровар'],['Охтирка',50.31,34.90,'охтирк'],
  ['Конотоп',51.24,33.20,'конотоп'],['Шостка',51.87,33.48,'шостк'],['Ніжин',51.05,31.89,'ніжин'],
].map(p => [...p.slice(0, 3), new RegExp(`(^|[^${L}])(${p[3]})`)]);
OBL.forEach((p, i) => OBL[i] = [...p.slice(0, 3), new RegExp(`(^|[^${L}])(${p[3]})`)]);

const TYPES = [
  ['kab', new RegExp(`(^|[^${L}'])каб(и|ів|ам|ах)?(?![${L}])|авіабомб|умпк`)],
  ['missile', /ракет|калібр|іскандер|х-?101|х-?59|х-?22|кинджал|циркон|балістик|крилат/],
  ['fpv', /fpv|фпв/],
  ['drone', /шахед|шахєд|герань|бпла|дрон|безпілотн/],
];
// Свідомо ігноруємо повідомлення про влучання/наслідки/роботу ППО: це чутлива інформація (коригування ударів).
const SKIP = /приліт|влучан|влучил|вибух|наслідк|загинул|постражд|пошкодж|ппо\s+працю|працює\s+ппо|збит|знищен|відбій|\bхлопк/;

const store = new Map();

function clean(h) {
  return h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

const CACHE = path.join(__dirname, 'geocache.json');
const GEO = new Map(Object.entries(fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {}));
const STREET = new RegExp(`(?<![${L}])(вул\\.?|вулиц\\S*|просп\\.?|проспект\\S*|пров\\.?|провулок|бульвар\\S*|шосе|мікрорайон\\S*|мкр\\.?|смт|с\\.|село|селі|села|селище|селищ\\S*)\\s+([${L}'’-]+)`, 'g');
const km = (a, b) => { const R = Math.PI / 180, x = (b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), y = (b.lat - a.lat) * R; return 6371 * Math.hypot(x, y); };
const gq = []; let busy = false;

// Точні координати: вулиця/село з тексту -> OpenStreetMap Nominatim (1 запит/с, з кешем на диску)
function geocode(q, near, maxKm, cb) {
  if (GEO.has(q)) { const g = GEO.get(q); if (g && km(g, near) < maxKm) cb(g); return; }
  if (gq.length < 60) { gq.push({ q, near, maxKm, cb }); drain(); }
}
async function drain() {
  if (busy) return; busy = true;
  while (gq.length) {
    const j = gq.shift();
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ua&accept-language=uk&q=' + encodeURIComponent(j.q),
        { headers: { 'user-agent': 'threatmap/1.0 (self-hosted)' } });
      const a = await r.json();
      const g = a[0] ? { lat: +a[0].lat, lon: +a[0].lon } : null;
      GEO.set(j.q, g); fs.writeFile(CACHE, JSON.stringify(Object.fromEntries(GEO)), () => {});
      if (g && km(g, j.near) < j.maxKm) j.cb(g);
    } catch (e) { console.error('geo', e.message); }
    await new Promise(r => setTimeout(r, 1100));
  }
  busy = false;
}

// Повідомлення розбивається на рядки: кожен рядок розбирається окремо (тип + місця + вулиця)
function ingest(post, t, text) {
  text.split("\n").forEach((line, n) => line.length > 3 && ingestLine(post + '#' + n, post, t, line));
}
function ingestLine(id0, post, t, text) {
  let low = text.toLowerCase();
  if (SKIP.test(low)) return;
  const type = (TYPES.find(([, re]) => re.test(low)) || [])[0];
  if (!type) return;
  const streets = [...low.matchAll(STREET)].map(m => `${m[1]} ${m[2]}`);
  low = low.replace(STREET, ' ');           // «вул. Київська» не має давати Київ/Київщину
  const places = [];
  for (const p of OBL) if (p[3].test(low)) { places.push(p); low = low.replace(p[3], ' '); }
  for (const p of CITY) if (p[3].test(low)) places.push(p);
  const cnt = +((low.match(/(\d+)\s*[xх×]?\s*(?=шахед|бпла|дрон|ракет|каб|герань|fpv|фпв)/) || [])[1] || 0) || 1;
  const ctx = places.find(p => !OBL.includes(p)) || places[0];
  for (const p of places.slice(0, 4)) {
    const id = id0 + '|' + p[0];
    if (store.has(id)) continue;
    const e = { id, t, type, count: Math.min(cnt, 99), place: p[0], lat: p[1], lon: p[2], precise: false,
      text: text.slice(0, 180), src: post.split('/')[0], link: 'https://t.me/' + post };
    store.set(id, e);
    if (p === ctx && streets[0])
      geocode(`${streets[0]}, ${p[0]}, Україна`, e, OBL.includes(p) ? 200 : 40,
        g => { e.lat = g.lat; e.lon = g.lon; e.precise = true; e.place = `${p[0]}, ${streets[0]}`; });
  }
}

async function poll(ch) {
  try {
    const r = await fetch(`https://t.me/s/${encodeURIComponent(ch)}`, { headers: { 'user-agent': 'Mozilla/5.0' } });
    const html = await r.text();
    for (const part of html.split('data-post="').slice(1)) {
      const post = part.slice(0, part.indexOf('"'));
      const t = Date.parse((part.match(/datetime="([^"]+)"/) || [])[1]);
      const m = part.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/);
      if (m && t && Date.now() - t < TTL) ingest(post, t, clean(m[1]));
    }
  } catch (e) { console.error(ch, e.message); }
}

cfg.channels.forEach((ch, i) => setTimeout(() => {
  poll(ch); setInterval(() => poll(ch), (cfg.pollSeconds || 25) * 1000);
}, i * 1500));
setInterval(() => { for (const [k, v] of store) if (Date.now() - v.t > TTL) store.delete(k); }, 60000);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer((req, res) => {
  if (req.url.startsWith('/api/events')) {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify([...store.values()].sort((a, b) => b.t - a.t)));
  }
  const f = path.join(__dirname, 'public', req.url === '/' ? 'index.html' : path.normalize(req.url).replace(/^(\.\.[/\\])+/, ''));
  fs.readFile(f, (e, d) => e ? (res.writeHead(404), res.end()) :
    (res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }), res.end(d)));
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
