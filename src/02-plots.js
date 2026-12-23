const textStyle = { fontFamily: 'Manrope, Arial, sans-serif', fontSize: 11 };
const lineColor = '#e5ecf2',
  labelColor = '#627590';
const axis = (dark = false) => ({
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: { ...textStyle, color: dark ? '#adc2d7' : labelColor, hideOverlap: true },
  splitLine: { lineStyle: { color: dark ? '#ffffff19' : lineColor, type: 'dashed' } },
});
function plot(opt, h = 300, zoom = false) {
  let id = 'plot' + queue.length;
  queue.push([id, opt]);
  return `<div class="chart" id="${id}" style="height:${h}px"></div><div class="chartFoot"><span>${zoom ? 'Drag the timeline to zoom' : 'Hover or tap for values'}</span>${button('Expand', `expandChart('${id}')`, 'link', 'full')}</div>`;
}
function expandChart(id) {
  const obj = queue.find((x) => x[0] === id);
  pop(
    $('#' + id)
      .closest('.card')
      .querySelector('h2').textContent,
    '<div id="expanded" style="height:67vh;margin-top:10px"></div>',
    true,
  );
  const c = draw('expanded', obj[1]);
  $('#modal').addEventListener(
    'close',
    () => {
      c.dispose();
      charts = charts.filter((x) => x !== c);
    },
    { once: true },
  );
}
function draw(id, opt) {
  const el = $('#' + id),
    chart = echarts.init(el, null, {
      renderer: 'canvas',
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    });
  chart.setOption({
    animation: false,
    color: pal,
    textStyle,
    aria: { enabled: true },
    tooltip: {
      confine: true,
      trigger: 'item',
      textStyle: { fontFamily: 'Manrope', fontSize: 12 },
      ...opt.tooltip,
    },
    ...Object.fromEntries(Object.entries(opt).filter(([k]) => k !== 'tooltip')),
  });
  charts.push(chart);
  return chart;
}
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => charts.forEach((c) => c.resize()), 80);
});
window.addEventListener('beforeprint', () => charts.forEach((c) => c.resize()));
window.addEventListener('afterprint', () => charts.forEach((c) => c.resize()));
function legend(dark = false) {
  return {
    type: 'scroll',
    left: 0,
    top: 0,
    itemWidth: 10,
    itemHeight: 9,
    icon: 'roundRect',
    itemGap: 15,
    textStyle: { ...textStyle, color: dark ? '#e2eefb' : '#40536c', fontWeight: 600 },
    pageIconColor: dark ? '#eee' : '#45556d',
    pageTextStyle: { color: dark ? '#fff' : '#476074' },
  };
}
const gradient = (c) =>
  new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: c + '43' },
    { offset: 1, color: c + '02' },
  ]);
function line(x, series, unit = '', opts = {}) {
  const dark = opts.dark,
    zoom = opts.zoom !== false;
  const xStyle = axis(dark),
    yStyle = axis(dark);
  const dec = opts.dec ?? 2;
  const opt = {
    color: opts.colors || (dark ? neon : pal),
    legend: legend(dark),
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '—' : fmt(v, dec) + unit) },
    grid: { left: 5, right: 14, top: 46, bottom: zoom ? 47 : 8, containLabel: true },
    xAxis: {
      ...xStyle,
      type: 'category',
      data: x,
      boundaryGap: false,
      splitLine: { show: false },
      axisLabel: {
        ...xStyle.axisLabel,
        margin: 11,
        formatter: (v) =>
          /^\d{4}-\d\d-/.test(v)
            ? new Date(v + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
            : v,
      },
    },
    yAxis: {
      ...yStyle,
      type: 'value',
      scale: true,
      min: opts.min,
      max: opts.max,
      splitNumber: 5,
      axisLabel: { ...yStyle.axisLabel, formatter: (v) => v + unit },
    },
    dataZoom: zoom
      ? [
          {
            type: 'slider',
            height: 18,
            bottom: 4,
            brushSelect: false,
            showDetail: false,
            borderColor: 'transparent',
            backgroundColor: '#779bc421',
            fillerColor: '#548bd630',
            handleSize: 15,
          },
          { type: 'inside', zoomOnMouseWheel: 'ctrl', moveOnMouseMove: false },
        ]
      : [],
    series: series.map(([name, data, extra], i) => ({
      name,
      data,
      type: 'line',
      showSymbol: false,
      lineStyle: { width: i ? 1.65 : 2.05 },
      emphasis: { focus: 'series' },
      ...extra,
    })),
  };
  return plot(opt, opts.height || 305, zoom);
}
function bars(names, series, unit = '%', h = 275) {
  const ax = axis();
  return plot(
    {
      legend: legend(),
      tooltip: { trigger: 'axis', valueFormatter: (v) => fmt(v, 2) + unit },
      grid: { left: 6, right: 10, top: 46, bottom: 6, containLabel: true },
      xAxis: {
        ...ax,
        type: 'category',
        data: names,
        splitLine: { show: false },
        axisLabel: {
          ...ax.axisLabel,
          interval: names.length > 12 ? 'auto' : 0,
          formatter: (v) =>
            v
              .replace(' First', '\nFirst')
              .replace(' variance', '\nvariance')
              .replace(' Sharpe', '\nSharpe'),
        },
      },
      yAxis: { ...ax, type: 'value', axisLabel: { ...ax.axisLabel, formatter: (v) => v + unit } },
      series: series.map(([name, data, extra]) => ({
        name,
        type: 'bar',
        data,
        barMaxWidth: 40,
        itemStyle: { borderRadius: [4, 4, 0, 0] },
        ...extra,
      })),
    },
    h,
  );
}
function spark(data, i) {
  const lo = Math.min(...data),
    hi = Math.max(...data),
    coords = data
      .map(
        (x, j) =>
          `${((100 * j) / (data.length - 1)).toFixed(2)},${(40 - (36 * (x - lo)) / (hi - lo || 1)).toFixed(2)}`,
      )
      .join(' ');
  return `<svg class="spark" preserveAspectRatio="none" viewBox="0 0 100 45" aria-hidden="true"><defs><linearGradient id="s${i}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${pal[i]}" stop-opacity=".24"/><stop offset="1" stop-color="${pal[i]}" stop-opacity="0"/></linearGradient></defs><polygon points="0,45 ${coords} 100,45" fill="url(#s${i})"/><polyline points="${coords}" fill="none" stroke="${pal[i]}" stroke-linejoin="round" stroke-width="1.6"/></svg>`;
}
const ticksShort = ['RBL', 'IDFC First', 'Axis', 'HDFC'];
function allocation(w, labels = banks) {
  return (
    `<div class="stack">${w.map((v, i) => `<div style="width:${v}%;background:${pal[i]}"></div>`).join('')}</div>` +
    w
      .map(
        (v, i) =>
          `<div class="split rank"><span>${dot(pal[i])}${labels[i]}</span><b>${fmt(v)}%</b></div>`,
      )
      .join('')
  );
}
const pctCol = (arr, k) => arr.map((r) => 100 * r[k]);
function overview() {
  const ticker = grid(
    banks
      .map((b, i) => {
        const a = column(prices, i + 1);
        return `<div class="card kpi ticker"><div class="split"><h3>${dot(pal[i])}${b}</h3><span class="sub">${ticks[i]}</span></div><div class="split"><div><strong>₹${fmt(last(a))}</strong>${change(last(a) / a[0] - 1)}</div>${spark(
          a.filter((x, k) => k % Math.ceil(a.length / 90) === 0 || k === a.length - 1),
          i,
        )}</div></div>`;
      })
      .join(''),
    'four',
  );
  const comparison = card(
    mode === 0 ? 'Growth of ₹100' : 'Drawdown from peak',
    mode === 0 ? 'Adjusted closing prices rebased to 100' : 'Decline from the running high, in percent',
    line(
      mode ? dates.slice(1) : dates,
      banks.map((b, i) => [
        b,
        mode ? pctCol(rows('Drawdowns'), i + 1) : prices.map((r) => (100 * r[i + 1]) / prices[0][i + 1]),
      ]),
      mode ? '%' : '',
      { dark: true, height: 294 },
    ),
    seg(['Growth', 'Drawdown'], mode, 'mode'),
    'dark',
  );
  const best = ports[2];
  const portfolioPick = card(
    'Maximum Sharpe',
    'Long-only allocation · 6.5% risk-free rate',
    `<div class="grid" style="margin:14px 0"><div><div class="sub">Annualised return</div><b class="big">${pct(best[1])}</b></div><div><div class="sub">Sharpe ratio</div><b class="big">${fmt(best[3], 3)}</b></div></div>` +
      allocation(best.slice(4)) +
      `<div style="margin-top:12px">${button('Explore portfolio', "go('portfolio')", 'link', 'next')}</div>`,
  );
  const wins = rows('Summary')
    .filter((r) => r[7] > r[6])
    .map((r) => clean(r[0]));
  const pass = bounds.filter((r) => r[2] > r[4]).map((r) => clean(r[0]));
  const facts = [
    [
      'Portfolio risk',
      pct(ports[1][2]),
      `Minimum variance reduced annualised volatility by ${fmt((ports[0][2] - ports[1][2]) * 100)} percentage points versus equal weights.`,
    ],
    [
      'ARDL bounds test',
      pass.length + ' of 4',
      pass.length
        ? pass.join(' and ') + ' cleared the 5% upper bound.'
        : 'No bank cleared the 5% upper bound. IDFC First and Axis were inconclusive.',
    ],
    [
      'Filtered strategy',
      wins.length + ' of 4',
      `The filtered strategy beat buy and hold for ${wins.join(' and ')} before trading costs.`,
    ],
  ];
  const cards = grid(
    facts
      .map(([title, num, desc], i) =>
        card(
          title,
          '',
          `<b class="big">${num}</b><p style="font-size:13px">${desc}</p><br>${button(['Review risk', 'Inspect models', 'Run backtest'][i], ["go('portfolio',2)", "go('logic',1,7)", "go('trading')"][i], 'link', 'next')}`,
          `<span class="badge">${icon(['pie', 'model', 'trade'][i])}</span>`,
        ),
      )
      .join(''),
    'three',
  );
  return (
    ticker +
    grid(comparison + portfolioPick, 'wide') +
    `<div class="split" style="margin-top:25px"><h2>Research highlights</h2>${button('Investor analysis', "go('investor')", 'link', 'compare')}</div>` +
    cards +
    marketTable()
  );
}
function marketTable() {
  return tableCard(
    'Bank performance',
    [
      'Bank',
      'Total return',
      'Ann. mean',
      'Ann. risk',
      'Sharpe',
      'Max drawdown',
      'Skewness',
      'Excess kurtosis',
    ],
    assets.map((r, i) => [
      banks[i],
      delta(risk[i][5]),
      pct(r[1]),
      pct(r[2]),
      fmt(r[3], 3),
      pct(r[6]),
      fmt(r[4]),
      fmt(r[5]),
    ]),
    'Total returns compound across the period. Annualised means use 252 times the daily arithmetic mean.',
  );
}
