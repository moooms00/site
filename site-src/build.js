// Один скрипт сборки.
//   node build.js          -> собирает только эталон (reference:true) в ../dist
//   node build.js --all    -> собирает все точки по тому же шаблону + список
// Правило: нет данных -> блок не выводится. Ничего не выдумываем.
const fs = require('fs');
const path = require('path');

const root = __dirname;
const out = path.join(root, '..', 'dist');
const all = process.argv.includes('--all');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'businesses.json'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tel = (n) => 'tel:+' + n.replace(/\D/g, '');
const DEMO = 'Демо-концепт, не официальный сайт, удалим по первой просьбе';
const pl = (n, a, b, c) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d >= 2 && d <= 4 ? b : c; };
const comma = (v) => String(v).replace('.', ',');

const ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>';
const ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';

function page({ title, desc, body, bar = '', script = '' }) {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="theme-color" content="#0d0f13">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<style>${css}</style>
</head>
<body>
<div class="demo">${DEMO}</div>
${body}
${bar}
${script}
</body>
</html>`;
}

const MORE_SCRIPT = `<script>
document.querySelectorAll('[data-more]').forEach(function(btn){
  btn.addEventListener('click',function(){
    document.querySelectorAll('.svc[hidden]').forEach(function(el){el.hidden=false});
    btn.remove();
  });
});
</script>`;


// Встраиваем картинки и шрифт прямо в HTML: страница открывается откуда угодно, без соседних папок.
const mime = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff': 'font/woff' };
const dataUri = (file) => `data:${mime[path.extname(file)]};base64,${fs.readFileSync(file).toString('base64')}`;
function inlineAssets(html) {
  return html
    .replace(/url\("\.\.\/fonts\/([\w.-]+)"\)/g, (_, f) => `url("${dataUri(path.join(root, 'fonts', f))}")`)
    .replace(/src="\.\.\/img\/([\w.\/-]+)"/g, (_, f) => `src="${dataUri(path.join(root, 'img', f))}"`);
}

const VISIBLE = 8;

function business(b) {
  const p0 = b.phones[0];
  const items = b.serviceItems && b.serviceItems.length ? b.serviceItems : b.services.map((s) => ({ cat: '', name: s }));
  const priceOf = (name) => {
    const r = (b.prices || []).find((x) => x.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(x.name.toLowerCase()));
    return r ? r.price : '';
  };
  const hasPrices = (b.prices || []).length > 0;

  // HERO (текст слева, фото входа справа)
  const ph = b.photos || {};
  const img = (f, cls = '', eager = false) =>
    f ? `<img${cls ? ` class="${cls}"` : ''} src="${esc(f.src)}" alt="${esc(f.alt || '')}" style="object-position:${esc(f.pos || '50% 50%')}"${eager ? '' : ' loading="lazy"'}>` : '';
  const hero = `<header class="hero"><div class="wrap hero-grid">
<div class="hero-text">
<div class="tags"><span class="tag hot">${esc(b.category)}</span>${b.district ? `<span class="tag">${esc(b.district)}</span>` : ''}</div>
<h1${Math.max(...b.name.split(/\s+/).map((w) => w.length)) > 10 ? ' class="long"' : ''}>${esc(b.name)}</h1>
${b.lead ? `<p class="lead">${esc(b.lead)}</p>` : ''}
<div class="cta">
${p0 ? `<a class="btn main" href="${tel(p0.num)}">${ICON_PHONE}Позвонить</a>` : ''}
${b.gis ? `<a class="btn ghost" href="${esc(b.gis)}" rel="noopener" target="_blank">${ICON_PIN}Маршрут</a>` : ''}
</div>
${p0 ? `<a class="hero-phone" href="${tel(p0.num)}">${esc(p0.num)}</a>` : ''}
${b.address ? `<p class="hero-addr">${esc(b.address)}</p>` : ''}
</div>
${ph.hero ? `<figure class="hero-photo">${img(ph.hero, '', true)}</figure>` : ''}
</div></header>`;

  // ФОТО РАБОТ (только если есть)
  const g = ph.gallery || [];
  const gallery = g.length
    ? `<div class="wrap"><div class="strip n${Math.min(g.length, 3)}">${g.slice(0, 3).map((f) => `<figure>${img(f)}</figure>`).join('')}</div></div>`
    : '';

  // УСЛУГИ
  const rest = items.length - VISIBLE;
  const services = items.length
    ? `<section><div class="wrap"><div class="eyebrow">Услуги${hasPrices ? ' и цены' : ''}</div><h2>Что мы делаем</h2>
<div class="grid">${items
        .map((it, i) => {
          const pr = priceOf(it.name);
          return `<div class="svc"${i >= VISIBLE ? ' hidden' : ''}>${it.cat ? `<span class="cat">${esc(it.cat)}</span>` : ''}<span class="nm">${esc(it.name)}</span>${pr ? `<span class="pr">${esc(pr)}</span>` : ''}</div>`;
        })
        .join('')}</div>
${rest > 0 ? `<button class="more" data-more type="button">Ещё ${rest} ${pl(rest, 'услуга', 'услуги', 'услуг')}<b>+</b></button>` : ''}
${hasPrices ? `<p class="fine">${b.prices.filter((x) => x.note).map((x) => `${esc(x.name)}: ${esc(x.note)}. `).join('')}Итоговая цена зависит от машины и объёма работ. Точнее — по телефону ${p0 ? `<a href="${tel(p0.num)}">${esc(p0.num)}</a>` : ''}.</p>` : ''}
</div></section>`
    : '';

  // ПОЧЕМУ К НАМ
  const why = b.why && b.why.length
    ? `<section><div class="wrap"><div class="eyebrow">Почему к нам</div><h2>За что ценят</h2><div class="why">${b.why
        .map((w, i) => `<div class="c"><div class="num">0${i + 1}</div><h3>${esc(w.t)}</h3><p>${esc(w.d)}</p></div>`)
        .join('')}</div></div></section>`
    : '';

  // ОТЗЫВЫ
  let reviews = '';
  if (b.rating || (b.reviews && b.reviews.length)) {
    const score = b.rating
      ? `<div class="score"><div class="big">${comma(b.rating.value)}</div><div class="stars" style="--p:${Math.round((parseFloat(b.rating.value) / 5) * 100)}%" aria-hidden="true">★★★★★</div>
<p class="sub">${b.rating.count} ${pl(b.rating.count, 'оценка', 'оценки', 'оценок')}</p>${b.gis ? `<a href="${esc(b.gis)}" rel="noopener" target="_blank">${b.rating.reviews} ${pl(b.rating.reviews, 'отзыв', 'отзыва', 'отзывов')} в 2ГИС →</a>` : `<span class="sub">${b.rating.reviews} ${pl(b.rating.reviews, 'отзыв', 'отзыва', 'отзывов')} в 2ГИС</span>`}</div>`
      : '';
    const quotes = (b.reviews || []).map((r) => `<div class="q"><i>“</i><p>${esc(r)}.</p></div>`).join('');
    reviews = `<section><div class="wrap"><div class="eyebrow">Отзывы</div><h2>Что говорят клиенты</h2>
<div class="rev">${score}${quotes}</div>
${(b.reviews || []).length ? `<p class="fine">Пересказ отзывов своими словами, без имён авторов.${b.gis ? ` Оригиналы — <a href="${esc(b.gis)}" rel="noopener" target="_blank">в карточке 2ГИС</a>.` : ''}</p>` : ''}
</div></section>`;
  }

  // КАК ДОБРАТЬСЯ
  const rows = [];
  if (b.phones.length)
    rows.push([
      b.phones.length > 1 ? 'Телефоны' : 'Телефон',
      b.phones.map((p) => `<a href="${tel(p.num)}">${esc(p.num)}</a>${p.label ? ` <small>— ${esc(p.label)}</small>` : ''}`).join('<br>'),
    ]);
  if (b.email) rows.push(['E-mail', `<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>`]);
  if (b.site) rows.push(['Сайт', `<a href="${esc(b.site)}" rel="noopener" target="_blank">${esc(b.siteLabel || b.site)}</a>`]);
  if (b.vk) rows.push(['ВКонтакте', `<a href="${esc(b.vk)}" rel="noopener" target="_blank">${esc(b.vk.replace('https://', ''))}</a>`]);
  if (b.messengers && b.messengers.length) rows.push(['Мессенджеры', esc(b.messengers.join(', '))]);
  (b.branches || []).forEach((br) =>
    rows.push(['Второй филиал', `${esc(br.address)}${br.phone ? `<br><a href="${tel(br.phone)}">${esc(br.phone)}</a>` : ''}`])
  );

  const hours = b.hours.length
    ? `<div class="hours"><h3>Режим работы</h3><table>${b.hours.map((h) => `<tr><td>${esc(h.days)}</td><td>${esc(h.time)}</td></tr>`).join('')}</table>${b.hoursNote ? `<p class="fine" style="margin-top:10px">${esc(b.hoursNote)}</p>` : ''}</div>`
    : '';

  const addrParts = b.address ? b.address.split(',') : [];
  const way = b.address || rows.length || hours
    ? `<section><div class="wrap"><div class="eyebrow">Как добраться</div>
<div class="way"><div>
${b.address ? `<h2 class="addr-big">${esc(addrParts.slice(0, 2).join(','))}</h2><p class="muted">${esc(addrParts.slice(2).join(',').trim() || 'Красноярск')}</p>` : ''}
${rows.length ? `<dl class="dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
${b.gis ? `<a class="btn ghost" href="${esc(b.gis)}" rel="noopener" target="_blank">${ICON_PIN}Построить маршрут</a>` : ''}
</div>${hours}</div></div></section>`
    : '';

  const body = `${hero}${gallery}<main>${services}${why}${reviews}${way}</main>
<footer><div class="wrap"><p>${DEMO}. Данные взяты из открытых источников (2ГИС, Яндекс.Карты и др.) и могут устареть.</p>${all ? '<p><a href="../index.html">← Все демо</a></p>' : ''}</div></footer>`;

  const bar = p0 ? `<div class="bar"><a class="btn main" href="${tel(p0.num)}">${ICON_PHONE}Позвонить</a>${b.gis ? `<a class="btn ghost" href="${esc(b.gis)}" rel="noopener" target="_blank">${ICON_PIN}Маршрут</a>` : ''}</div>` : '';
  return page({
    title: `${b.name} — ${b.category}, Красноярск (демо)`,
    desc: `${DEMO}. ${b.name}, ${b.category}.`,
    body,
    bar,
    script: items.length > VISIBLE ? MORE_SCRIPT : '',
  });
}

const targets = all ? data : data.filter((b) => b.reference);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(root, 'fonts', 'roboto-var.woff'), path.join(out, 'fonts', 'roboto-var.woff'));
fs.copyFileSync(path.join(root, 'fonts', 'OFL-Roboto.txt'), path.join(out, 'fonts', 'OFL-Roboto.txt'));
if (fs.existsSync(path.join(root, 'img'))) fs.cpSync(path.join(root, 'img'), path.join(out, 'img'), { recursive: true });
for (const b of targets) {
  fs.mkdirSync(path.join(out, b.slug), { recursive: true });
  fs.writeFileSync(path.join(out, b.slug, 'index.html'), inlineAssets(business(b)));
}

if (all) {
  const idx = `<header class="hero"><div class="wrap"><div class="tags"><span class="tag hot">Красноярск</span></div><h1>Демо-концепты автосервисов</h1><p class="lead">${data.length} ${pl(data.length, 'страница', 'страницы', 'страниц')}. Черновики, а не официальные сайты компаний.</p></div></header>
<main><section><div class="wrap"><div class="list">${data
    .map((b) => `<a href="${b.slug}/index.html"><b>${esc(b.name)}</b><span>${esc(b.category)}${b.address ? ' · ' + esc(b.address.split(',')[0]) : ''}</span></a>`)
    .join('')}</div></div></section></main><footer><div class="wrap"><p>${DEMO}.</p></div></footer>`;
  fs.writeFileSync(path.join(out, 'index.html'), page({ title: 'Демо-концепты автосервисов, Красноярск', desc: DEMO, body: idx }));
} else {
  // одна страница: корень перенаправляет на эталон
  const ref = targets[0];
  fs.writeFileSync(
    path.join(out, 'index.html'),
    `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=${ref.slug}/index.html"><a href="${ref.slug}/index.html">${esc(ref.name)}</a>`
  );
}
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('built', targets.length, 'page(s) ->', out);
