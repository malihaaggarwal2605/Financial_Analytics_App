'use strict';
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const banks = ['RBL Bank', 'IDFC First Bank', 'Axis Bank', 'HDFC Bank'],
  ids = banks.map((s) => s.replaceAll(' ', '_')),
  ticks = ['RBLBANK', 'IDFCFIRSTB', 'AXISBANK', 'HDFCBANK'];
const pal = ['#3661ed', '#9861df', '#008c79', '#e17b28', '#d03f69', '#538da6', '#294473', '#9a6540'],
  neon = ['#86abff', '#c5a5ff', '#52e9c2', '#ffc17c'];
const paths = {
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  pie: 'M10 3a9 9 0 1 0 11 11H10z M14 2v8h8a9 9 0 0 0-8-8',
  model: 'M3 20V4 M3 20h18 M6 16 20 5 M7 10h1 M13 15h1 M18 11h1 M12 6h1',
  trade: 'M5 3v4m0 9v4M3 7h4v9H3z M12 5V2m0 11v4M10 5h4v8h-4z M19 6v5m0 7v4M17 11h4v7h-4z',
  compare: 'M5 6h15l-4-4 M19 18H4l4 4 M6 10l-4 4 M18 14l4-4',
  data: 'M3 6a9 3 0 1 0 18 0a9 3 0 1 0-18 0 M3 6v12a9 3 0 0 0 18 0V6 M3 12a9 3 0 0 0 18 0',
  help: 'M12 22a10 10 0 1 1 .01 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  next: 'M4 12h16m-6-6 6 6-6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M5 19 19 5',
  play: 'M6 4v16l13-8z',
  house: 'M3 11l9-8 9 8 M5 9.5V21h5v-6h4v6h5V9.5',
  calendar: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16',
  reset: 'M3 5v5h5M3 10a9 9 0 1 1 2 8',
  chart: 'M3 19h18M5 15l5-6 4 4 7-9',
  full: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  print: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6z',
};
const icon = (key, w = 18) =>
  `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const PAGES = [
  { key: 'home', label: 'Home', icon: 'house', head: 'Welcome to BankLab', desc: '' },
  { key: 'overview', label: 'Overview', icon: 'home', head: 'Market overview', desc: 'Four Indian bank stocks, measured over the same trading window.' },
  { key: 'guide', label: 'Demo guide', icon: 'play', head: 'Demo guide', desc: 'A step-by-step walkthrough of the app. Click a step to open its starting view.' },
  { key: 'library', label: 'Data library', icon: 'data', head: 'Data library', desc: 'Inspect the underlying observations, model results and original charts.' },
  { key: 'logic', label: 'ARDL logic', icon: 'model', head: 'ARDL logic', desc: 'From returns and risk to AR, ARMA, moving-average, VAR, VECM and ARDL models, step by step.' },
  { key: 'portfolio', label: 'Portfolio', icon: 'pie', head: 'Portfolio optimisation', desc: 'Explore portfolio weights, risk and historical performance.' },
  { key: 'trading', label: 'Algorithmic trading', icon: 'trade', head: 'Algorithmic trading', desc: 'Test two moving-average strategies against buying and holding.' },
  { key: 'investor', label: 'Investor analysis', icon: 'compare', head: 'Investor analysis', desc: 'What an investor would conclude, and how it changes when the window expands from one year to five.' },
];
const pageIndex = (k) => (typeof k === 'number' ? k : PAGES.findIndex((p) => p.key === k));
const pageKey = () => PAGES[page].key;
let page = 0,
  lt = 0,
  year = 5,
  bank = 0,
  tab = 0,
  mode = 0,
  selected = 2,
  fee = 0,
  capital = 100000,
  weights = [25, 25, 25, 25],
  examples = 0,
  other = 1,
  view = 0,
  chartKey = 0,
  dataKey = 0,
  priceMode = 0,
  rf = 6.5;
let D,
  T,
  dates,
  prices,
  returns,
  ports,
  assets,
  risk,
  models,
  bounds,
  logData,
  fit,
  charts = [],
  queue = [],
  exportsList = [];
const rows = (k) => T[k].slice(1),
  column = (r, i) => r.map((x) => x[i]),
  last = (a) => a[a.length - 1],
  sum = (a) => a.reduce((s, x) => s + x, 0),
  avg = (a) => sum(a) / a.length;
const fmt = (v, d = 2) =>
  v == null || !Number.isFinite(+v)
    ? '—'
    : (+v).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (v, d = 2) => (v == null ? '—' : fmt(v * 100, d) + '%'),
  sign = (v) => (v > 0 ? '+' : ''),
  delta = (v) => sign(v) + pct(v),
  cash = (v) => '₹' + fmt(v, 0);
const tiny = (v) => (v == null ? '—' : Math.abs(v) < 0.0001 && v !== 0 ? v.toExponential(2) : fmt(v, 4));
const stamp = (s) =>
  new Date(s + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const clean = (s) =>
  String(s ?? 'Series')
    .replaceAll('_', ' ')
    .replace(' (long-only tangency)', '')
    .replace(' (shorting allowed)', '');
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const dot = (c) => `<i class="key" style="background:${c}"></i>`;
const tag = (s, cls = '') => `<span class="tag ${cls}">${s}</span>`,
  change = (v) => tag(delta(v), v < 0 ? 'down' : '');
const note = (s, amber = false) => `<div class="note ${amber ? 'amber' : ''}">${s}</div>`;
const button = (s, fn, cls = 'action', i = '') =>
  `<button class="${cls}" onclick="${fn}">${i ? icon(i, 16) : ''}${s}</button>`;
const seg = (items, value, key, cls = 'seg') =>
  `<div class="${cls}">${items.map((s, i) => `<button class="${i === value ? 'active' : ''}" aria-pressed="${i === value}" onclick="${key}=${i};render(true)">${s}</button>`).join('')}</div>`;
const tabs = (items) => seg(items, tab, 'tab', 'tabs');
const dropdown = (label, items, val, key) =>
  `<select aria-label="${label}" onchange="${key}=+this.value;render(true)">${items.map((s, i) => `<option value="${i}" ${i === val ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
const picker = () => dropdown('Bank', banks, bank, 'bank');
const card = (title, sub, body, controls = '', cls = '') =>
  `<section class="card ${cls}"><div class="split"><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${controls}</div>${body}</section>`;
const metric = (label, value, sub = '') =>
  `<div class="card kpi"><h3>${label}</h3><strong>${value}</strong><div class="sub">${sub}</div></div>`;
const grid = (content, cls = '') => `<div class="grid ${cls}">${content}</div>`;
function saveFile(name, content, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function binary(name, str, type) {
  saveFile(
    name,
    Uint8Array.from(atob(str), (c) => c.charCodeAt(0)),
    type,
  );
}
function csv(n) {
  const [name, arr] = exportsList[n];
  saveFile(
    'BankLab_' + name.replaceAll(' ', '_') + '_' + year + 'Y.csv',
    '\ufeff' +
      arr
        .map((r) => r.map((x) => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(','))
        .join('\r\n'),
    'text/csv;charset=utf-8',
  );
}
function table(head, body) {
  return (
    '<div class="scroll" tabindex="0"><table><thead><tr>' +
    head.map((h) => `<th>${h}</th>`).join('') +
    '</tr></thead><tbody>' +
    body.map((r) => '<tr>' + r.map((x) => `<td>${x ?? '—'}</td>`).join('') + '</tr>').join('') +
    '</tbody></table></div>'
  );
}
function tableCard(title, head, data, sub = '', raw = null) {
  let n =
    exportsList.push([
      title,
      raw || [head, ...data.map((r) => r.map((x) => String(x ?? '').replace(/<[^>]*>/g, '')))],
    ]) - 1;
  return card(title, sub, table(head, data), button('CSV', `csv(${n})`, 'link', 'download'));
}
function rawTable(key, sub = '', filter = false) {
  let arr = rows(key).filter((x) => !filter || x[0] === ids[bank]);
  return tableCard(
    key,
    T[key][0].map(clean),
    arr.map((r) =>
      r.map((x) =>
        typeof x === 'number' ? (Number.isInteger(x) ? x : tiny(x)) : x == null ? '—' : esc(clean(x)),
      ),
    ),
    sub,
    [T[key][0], ...arr],
  );
}
function pop(title, html, wide = false) {
  const el = $('#modal');
  el.style.width = wide ? 'min(1240px,96vw)' : 'min(650px,94vw)';
  el.innerHTML = `<div class="split"><h2>${title}</h2>${button('Close', "document.querySelector('dialog').close()", 'action', 'close')}</div>${html}`;
  el.showModal();
  el.scrollTop = 0;
}
function go(n, section = 0, logicTab = null) {
  $('#modal').close();
  $('#rail').classList.remove('open');
  page = pageIndex(n);
  tab = section;
  if (logicTab !== null) lt = logicTab;
  else if (PAGES[page].key === 'logic') lt = 0;
  render();
  window.scrollTo(0, 0);
}
function resetAll() {
  override = null;
  fast = 12;
  slow = 26;
  examples = 0;
  year = 5;
  bank = 0;
  mode = 0;
  selected = 2;
  fee = 0;
  rf = 6.5;
  weights = [25, 25, 25, 25];
  capital = 100000;
  other = 1;
  view = 0;
  chartKey = 0;
  dataKey = 0;
  priceMode = 0;
  lt = 0;
  go(0);
}
function nav() {
  $('#rail').innerHTML =
    `<div class="logo"><svg width="32" height="34" viewBox="0 0 32 34"><path fill="#58e3bd" d="M1 18l8-5v16l-8 4zm11-6 8-5v22l-8 4zm11-6 8-5v28l-8 4z"/></svg><div>Bank<span>Lab</span></div></div><nav aria-label="Workspace">` +
    PAGES.map(
      (p, i) =>
        (i === 0 ? '<div class="cap">Start here</div>' : i === 4 ? '<div class="cap">Analysis</div>' : '') +
        `<button ${i === page ? 'class="active" aria-current="page"' : ''} onclick="go(${i})">${icon(p.icon)}${p.label}</button>`,
    ).join('') +
    `</nav>${button('Methodology', 'methods()', 'railbtn', 'help')}<div class="foot"><div class="snapshot"><b><i class="dot"></i>Project snapshot</b>18 December 2026<br>Daily data · NSE · INR</div>${button('Reset workspace', 'resetAll()', 'railbtn', 'reset')}</div>`;
  const noYear = ['home', 'guide', 'investor'].includes(pageKey());
  $('#bar').innerHTML =
    `<div class="row"><button class="mobile" aria-label="Menu" onclick="document.querySelector('aside').classList.toggle('open')">${icon('menu')}</button><span class="crumb muted">Financial Analytics</span><span class="crumb muted">/</span>${PAGES[page].label}</div><div class="row">${!noYear ? `<div class="seg">${[1, 5].map((y) => button(y + 'Y', `year=${y};render(true)`, year === y ? 'active' : '')).join('')}</div>` : ''}${pageKey() !== 'home' ? button('<span class="mhide">Next: ' + (PAGES[page + 1] ? PAGES[page + 1].label : 'Home') + '</span><span class="mobile">Next</span>', `go(${(page + 1) % PAGES.length})`, 'action', 'next') : ''}${button('<span class="mhide">Print / PDF</span><span class="mobile">Print</span>', 'window.print()', 'action', 'print')}</div>`;
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('aside,.mobile')) $('#rail').classList.remove('open');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#rail').classList.remove('open');
});
function render(preserve = false) {
  const scroll = preserve ? window.scrollY : 0;
  charts.forEach((c) => c.dispose());
  charts = [];
  queue = [];
  exportsList = [];
  D = DB[year];
  T = D.t;
  prices = rows('Daily Prices');
  dates = column(prices, 0);
  returns = rows('Daily Returns');
  ports = rows('Portfolios');
  assets = rows('Asset Statistics');
  risk = rows('Downside Risk');
  models = rows('Model Selection');
  bounds = rows('Bounds Test');
  logData = rows('Log Data');
  fit = rows('Fitted Values');
  nav();
  const key = pageKey(),
    fns = { home, overview, guide: guidePage, library, logic, portfolio, trading, investor: compare };
  const state =
    key === 'investor'
      ? tag('1Y vs 5Y', 'neutral')
      : key === 'home' || key === 'guide'
        ? ''
      : `<div class="row muted" style="font-size:12px">${icon('calendar', 16)}${stamp(dates[0])} – ${stamp(last(dates))}</div>`;
  $('#main').innerHTML =
    (key === 'home' ? '' : `<div class="split title"><div><h1>${PAGES[page].head}</h1><p>${PAGES[page].desc}</p></div>${state}</div>`) +
    fns[key]() +
    `<footer>BankLab &nbsp; / &nbsp; Financial Analytics · Historical project data · ${key === 'investor' || key === 'home' || key === 'guide' ? 'Both windows end 18 Dec 2026' : dates.length + ' trading days · ' + logData.length + ' aligned macro observations'} · Educational use only</footer>`;
  queue.forEach(([id, opt]) => draw(id, opt));
  const active = $('.tabs .active');
  if (active)
    active.parentNode.scrollLeft = Math.max(0, active.offsetLeft - active.parentNode.offsetLeft - 20);
  window.scrollTo(0, scroll);
}
