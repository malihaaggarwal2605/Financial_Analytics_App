// ARDL logic: Return -> Risk -> AR -> ARMA -> Moving average -> VAR -> VECM -> ARDL
const LOGIC = [
  ['Return', 'How much did each stock earn?'],
  ['Risk', 'How much did it swing, and how badly could it fall?'],
  ['AR', 'Do past returns predict today’s return?'],
  ['ARMA', 'Do past returns and past shocks together do better?'],
  ['Moving average', 'Do past shocks alone explain returns, and what do price averages show?'],
  ['VAR', 'Do the banks and the Nifty move each other?'],
  ['VECM', 'Are prices tied together in the long run?'],
  ['ARDL', 'How do bank prices respond to the Nifty and USD/INR, short and long run?'],
];
const allNames = () => [...banks, 'Nifty 50'];
const nm = (s) => clean(s).replace('Nifty50', 'Nifty 50');
const sig = (p) => (p < 0.05 ? tag('Significant', '') : tag('Not significant', 'neutral'));

function logic() {
  const chain =
    `<div class="chain" role="tablist">` +
    LOGIC.map(
      ([t, q], i) =>
        `<button role="tab" class="${i === lt ? 'active' : ''} ${i < lt ? 'done' : ''}" aria-selected="${i === lt}" onclick="lt=${i};tab=0;render(true)"><span>${i + 1}</span><b>${t}</b></button>`,
    ).join('<i aria-hidden="true">›</i>') +
    '</div>';
  const why = `<div class="question"><span>Step ${lt + 1} of 8</span><b>${LOGIC[lt][1]}</b>${lt < 7 ? button('Next step: ' + LOGIC[lt + 1][0], `lt=${lt + 1};tab=0;render()`, 'link', 'next') : ''}</div>`;
  const body = [lgReturn, lgRisk, lgAR, lgARMA, lgMA, lgVAR, lgVECM, ardl][lt]();
  return chain + why + body;
}

// ---------- 1. Return
function lgReturn() {
  const R = D.ts.rr,
    t = R.table,
    sel = t[bank];
  const best = t.slice(0, 4).reduce((a, b) => (b[1] > a[1] ? b : a));
  const h = R.hist[ids[bank]],
    edges = R.hist_edges;
  const centres = h.map((_, i) => fmt((edges[i] + edges[i + 1]) / 2, 2));
  return (
    `<div class="split"><div class="row">${picker()}</div><span class="sub">Simple daily returns · annualised with 252 trading days</span></div>` +
    grid(
      metric('Annualised return · ' + banks[bank], pct(sel[1]), 'Average daily return × 252') +
        metric('Total return', pct(sel[2]), stamp(D.ts.start) + ' – ' + stamp(D.ts.end)) +
        metric('Up days', pct(sel[6], 1), 'Share of days with a positive return') +
        metric('Nifty 50 annualised return', pct(t[4][1]), 'Market benchmark'),
      'four',
    ) +
    grid(
      card(
        'Monthly returns · ' + banks[bank] + ' vs Nifty 50',
        'Compounded within each calendar month',
        bars(R.months, [
          [banks[bank], R.monthly[ids[bank]], { itemStyle: { color: pal[bank], borderRadius: [3, 3, 0, 0] } }],
          ['Nifty 50', R.monthly.Nifty50, { itemStyle: { color: '#9fb1c7', borderRadius: [3, 3, 0, 0] } }],
        ]),
      ) +
        card(
          'Distribution of daily returns · ' + banks[bank],
          'Days in each 0.25% band of daily log return; the end bars collect all days beyond ±6%',
          bars(centres, [['Days', h, { itemStyle: { color: pal[bank] }, barCategoryGap: '8%' }]], '', 275),
        ),
    ) +
    tableCard(
      'Return statistics',
      ['Series', 'Annualised return', 'Total return', 'Average day', 'Best day', 'Worst day', 'Up days', 'Skewness', 'Excess kurtosis'],
      t.map((r) => [nm(r[0]), pct(r[1]), pct(r[2]), pct(r[3], 3), pct(r[4]), pct(r[5]), pct(r[6], 1), fmt(r[7], 3), fmt(r[8], 2)]),
      'Bank figures match the portfolio workbook. Negative skewness and high kurtosis mean large falls happen more often than a normal distribution suggests.',
    ) +
    note(
      `<b>${clean(best[0])}</b> earned the most at ${pct(best[1])} a year, against ${pct(t[4][1])} for the Nifty 50. Every bank has fat tails (excess kurtosis above zero), so the next step looks at risk, not just return.`,
    )
  );
}

// ---------- 2. Risk
function lgRisk() {
  const R = D.ts.rr,
    k = R.risk,
    s = k[bank];
  const high = k.slice(0, 4).reduce((a, b) => (b[6] > a[6] ? b : a));
  return (
    `<div class="split"><div class="row">${picker()}</div><span class="sub">Historical method · 95% confidence · one trading day</span></div>` +
    grid(
      metric('Volatility · ' + banks[bank], pct(s[1]), 'Annualised standard deviation') +
        metric('Daily VaR 95%', pct(s[3]), '1 day in 20 loses more than this') +
        metric('Daily ES 95%', pct(s[4]), 'Average loss on those worst days') +
        metric('Beta to Nifty 50', fmt(s[6], 2), 'Move for a 1% market move'),
      'four',
    ) +
    card(
      '30-day rolling volatility',
      'Annualised standard deviation of daily returns over the previous 30 trading days',
      line(
        R.roll_dates,
        allNames().map((b, i) => [b, R.roll[i < 4 ? ids[i] : 'Nifty50'], i === 4 ? { lineStyle: { width: 2.2, type: 'dashed', color: '#7d8da3' }, itemStyle: { color: '#7d8da3' } } : {}]),
        '%',
        { dec: 1 },
      ),
    ) +
    grid(
      card(
        'Beta and correlation with the Nifty 50',
        'Beta above 1 means the stock amplifies market moves',
        bars(ticksShort, [
          ['Beta', k.slice(0, 4).map((r) => r[6]), { itemStyle: { color: '#345ae5', borderRadius: [4, 4, 0, 0] } }],
          ['Correlation', k.slice(0, 4).map((r) => r[7]), { itemStyle: { color: '#58c7a8', borderRadius: [4, 4, 0, 0] } }],
        ], ''),
      ) +
        card(
          'Value at Risk and Expected Shortfall',
          'Daily loss on a bad day (VaR) and on the average of the worst 5% of days (ES)',
          bars([...ticksShort, 'Nifty 50'], [
            ['VaR 95%', k.map((r) => r[3] * 100), { itemStyle: { color: '#e17b28', borderRadius: [4, 4, 0, 0] } }],
            ['ES 95%', k.map((r) => r[4] * 100), { itemStyle: { color: '#d03f69', borderRadius: [4, 4, 0, 0] } }],
          ]),
        ),
    ) +
    tableCard(
          'Risk statistics',
          ['Series', 'Volatility', 'Downside vol.', 'VaR 95%', 'ES 95%', 'Max drawdown', 'Beta', 'Correlation'],
          k.map((r) => [nm(r[0]), pct(r[1]), pct(r[2]), pct(r[3]), pct(r[4]), pct(r[5]), fmt(r[6], 3), fmt(r[7], 3)]),
          'Downside volatility uses only negative days. Drawdown is the largest fall from a previous high.',
        ) +
    note(
      `All four banks are more volatile than the Nifty 50, and <b>${clean(high[0])}</b> has the highest beta (${fmt(high[6], 2)}). Return and risk describe the past; the next steps ask whether returns can be <b>modelled and forecast</b>.`,
    )
  );
}

// ---------- shared pieces for AR / ARMA / MA
function coefTable(m, title) {
  return tableCard(
    title,
    ['Term', 'Coefficient', 'Std error', 'p-value', ''],
    m.params.map((r) => [r[0].replace('const', 'Constant').replace('ar.L', 'φ').replace('ma.L', 'θ'), fmt(r[1], 4), fmt(r[2], 4), pv(r[3]), sig(r[3])]),
    'φ = autoregressive term (past return); θ = moving-average term (past shock). Returns are in percent.',
  );
}
function forecastChart(m, title) {
  const x = [...m.dates, ...m.forecast.map((_, i) => 'Day +' + (i + 1))],
    pad = (a, n) => [...a, ...Array(n).fill(null)],
    pre = (a, n) => [...Array(n).fill(null), ...a];
  const n = m.dates.length,
    f = m.forecast;
  return card(
    title,
    'Last 60 trading days, then a 10-day forecast with a 95% interval',
    line(
      x,
      [
        ['Actual', pad(m.actual, f.length)],
        ['Fitted', pad(m.fitted, f.length), { lineStyle: { width: 1.8, type: 'dashed' } }],
        ['Forecast', pre(f.map((r) => r[0]), n), { lineStyle: { width: 2.4 } }],
        ['95% interval', pre(f.map((r) => r[1]), n), { lineStyle: { width: 1, type: 'dotted' } }],
        ['', pre(f.map((r) => r[2]), n), { lineStyle: { width: 1, type: 'dotted', color: '#9aa8ba' }, itemStyle: { color: '#9aa8ba' } }],
      ],
      '%',
      { colors: ['#2b58cb', '#e78527', '#00795f', '#9aa8ba'], dec: 3, zoom: false },
    ),
  );
}
function orderBars(list, label) {
  const lo = Math.min(...list.map((r) => r[1]));
  return bars(
    list.map((r) => label + '(' + r[0] + ')'),
    [['AIC', list.map((r) => ({ value: r[1], itemStyle: { color: r[1] === lo ? '#00795f' : '#c4d1df', borderRadius: [4, 4, 0, 0] } }))]],
    '',
    240,
  ).replace('<div class="chart"', '<div class="chart aicChart"');
}
function aicAxis() {
  // tighten y-axis on AIC charts so differences are visible
  queue.forEach(([id, opt]) => {
    if (opt.series && opt.series[0] && opt.series[0].name === 'AIC') {
      const v = opt.series[0].data.map((d) => d.value);
      const lo = Math.min(...v),
        hi = Math.max(...v);
      opt.yAxis.min = Math.floor(lo - (hi - lo) * 0.6 - 1);
      opt.yAxis.max = Math.ceil(hi + (hi - lo) * 0.2 + 1);
      opt.yAxis.axisLabel.formatter = (x) => fmt(x, 0);
    }
  });
}
function uniTop(m, name) {
  const co = m.params.filter((r) => r[0] !== 'const'),
    mixed = m.order[0] > 0 && m.order[1] > 0;
  const maxc = Math.max(...co.map((r) => Math.abs(r[1]))),
    net = sum(co.map((r) => r[1]));
  return grid(
    metric('Selected model · ' + banks[bank], name, 'Chosen by lowest AIC') +
      metric('AIC', fmt(m.aic, 1), 'Lower is better') +
      (mixed
        ? metric('Net effect (sum of φ and θ)', fmt(net, 3), Math.abs(net) < 0.15 ? 'φ and θ largely cancel out' : 'Some memory remains')
        : metric('Largest coefficient', fmt(maxc, 3), maxc < 0.15 ? 'Weak dependence on the past' : 'Some dependence on the past')) +
      metric('Ljung–Box p-value (10 lags)', pv(m.lb_p), m.lb_p > 0.05 ? 'No autocorrelation left' : 'Autocorrelation remains'),
    'four',
  );
}
const uniHead = (extra) =>
  `<div class="split"><div class="row">${picker()}</div><span class="sub">Daily log returns in % · ${extra}</span></div>`;

// ---------- 3. AR
function lgAR() {
  const u = D.ts.uni[ids[bank]],
    m = u.ar,
    p = m.order[0];
  const lags = u.acf.map((_, i) => i + 1);
  const band = (c) => ({ markLine: { silent: true, symbol: 'none', lineStyle: { color: '#c0392b', type: 'dashed' }, data: [{ yAxis: u.band }, { yAxis: -u.band }], label: { show: false } }, itemStyle: { color: c, borderRadius: [2, 2, 0, 0] } });
  const out =
    uniHead('AR(p), p = 1 to 5') +
    uniTop(m, 'AR(' + p + ')') +
    grid(
      card('Autocorrelation (ACF)', 'Correlation of returns with their own past; dashed lines = 95% significance band', bars(lags, [['ACF', u.acf, band('#345ae5')]], '', 240)) +
        card('Partial autocorrelation (PACF)', 'Direct effect of each lag; the PACF cut-off suggests the AR order', bars(lags, [['PACF', u.pacf, band('#9861df')]], '', 240)),
    ) +
    grid(card('Choosing the order', 'AIC for AR(1) to AR(5); the lowest is highlighted', orderBars(u.ar_aic, 'AR')) + coefTable(m, 'AR(' + p + ') coefficients')) +
    forecastChart(m, 'AR(' + p + ') fit and forecast · ' + banks[bank]) +
    note(
      `ADF test on returns: statistic ${fmt(u.adf[0], 2)}, p-value ${pv(u.adf[1])}, so returns are <b>stationary</b> and can be modelled directly. AIC picks <b>AR(${p})</b>. The coefficients are small, so yesterday’s return explains very little of today’s, and the forecast quickly settles at the average return. This is what an efficient market looks like.`,
    );
  aicAxis();
  return out;
}

// ---------- 4. ARMA
function lgARMA() {
  const u = D.ts.uni[ids[bank]],
    m = u.arma,
    [p, q] = m.order;
  const g = u.arma_grid,
    lo = Math.min(...g.filter((r) => r[0] && r[1]).map((r) => r[2]));
  const gridTable =
    '<div class="scroll" tabindex="0"><table class="heat"><thead><tr><th>AIC</th>' +
    [0, 1, 2].map((j) => `<th>q = ${j}</th>`).join('') +
    '</tr></thead><tbody>' +
    [0, 1, 2]
      .map(
        (i) =>
          `<tr><th>p = ${i}</th>` +
          [0, 1, 2]
            .map((j) => {
              const v = g.find((r) => r[0] === i && r[1] === j)[2];
              return `<td class="${v === lo ? 'pick' : ''}">${fmt(v, 1)}</td>`;
            })
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>';
  return (
    uniHead('ARMA(p, q), p and q = 1 or 2') +
    uniTop(m, `ARMA(${p}, ${q})`) +
    grid(
      card('Choosing p and q', 'AIC for every combination; the selected ARMA model is highlighted (p, q ≥ 1)', gridTable) +
        coefTable(m, `ARMA(${p}, ${q}) coefficients`),
    ) +
    forecastChart(m, `ARMA(${p}, ${q}) fit and forecast · ` + banks[bank]) +
    note(
      `ARMA combines past returns (φ) with past shocks (θ). For ${banks[bank]}, AIC selects <b>ARMA(${p}, ${q})</b>. When φ and θ are large with opposite signs they largely cancel out, which again means returns carry little memory. The Ljung–Box p-value of ${pv(m.lb_p)} checks that no pattern is left in the residuals.`,
    )
  );
}

// ---------- 5. Moving average
function lgMA() {
  const u = D.ts.uni[ids[bank]],
    m = u.ma,
    q = m.order[1];
  const px = column(prices, bank + 1),
    sma = (n) => px.map((_, i) => (i < n - 1 ? null : avg(px.slice(i - n + 1, i + 1))));
  const out =
    uniHead('MA(q), q = 1 to 5') +
    uniTop(m, 'MA(' + q + ')') +
    grid(card('Choosing the order', 'AIC for MA(1) to MA(5); the lowest is highlighted', orderBars(u.ma_aic, 'MA')) + coefTable(m, 'MA(' + q + ') coefficients')) +
    card(
      'Price moving averages · ' + banks[bank],
      'Adjusted close with 20-day and 50-day simple moving averages, the same idea the trading rules build on',
      line(
        dates,
        [
          ['Price', px],
          ['20-day average', sma(20), { lineStyle: { width: 1.6, type: 'dashed' } }],
          ['50-day average', sma(50), { lineStyle: { width: 1.6 } }],
        ],
        '',
        { colors: ['#2b58cb', '#e78527', '#00795f'], dec: 2 },
      ),
    ) +
    note(
      `Two meanings of “moving average”: the <b>MA(${q}) model</b> explains today’s return with ${q > 1 ? 'the last ' + q + ' random shocks' : 'yesterday’s random shock'}, and a <b>price moving average</b> smooths the price to show the trend. When the 20-day line crosses the 50-day line the trend may be turning, the basic signal behind the SMA strategies on the Algorithmic trading page.`,
    );
  aicAxis();
  return out;
}

// ---------- 6. VAR
function lgVAR() {
  const V = D.ts.var,
    gr = V.granger;
  const steps = Array.from({ length: V.irf.Nifty50.length }, (_, i) => 'Day ' + i);
  const sigOut = gr.filter((r) => r[4] < 0.05).map((r) => clean(r[0]));
  const sigIn = gr.filter((r) => r[2] < 0.05).map((r) => clean(r[0]));
  return (
    `<div class="split"><span class="sub">Five-variable VAR on daily log returns (%) · Nifty 50 + four banks · lag order by AIC</span></div>` +
    grid(
      metric('Lag order', 'VAR(' + V.lag + ')', 'AIC choice of 1 to 10 lags') +
        metric('Observations', V.nobs, stamp(D.ts.start) + ' – ' + stamp(D.ts.end)) +
        metric('Stable', V.stable ? 'Yes' : 'No', V.stable ? 'Shocks die out over time' : 'Check the model') +
        metric('Granger links at 5%', sigOut.length + sigIn.length, sigOut.length ? sigOut.join(', ') + ' → Nifty' : 'None found'),
      'four',
    ) +
    grid(
      card(
        'Impulse response to a Nifty 50 shock',
        'Response of each series (%) to a one-standard-deviation Nifty shock (orthogonalised, Nifty ordered first)',
        line(
          steps,
          V.cols.map((c, i) => {
            const col = i === 0 ? '#7d8da3' : pal[i - 1];
            return [nm(c), V.irf[c], { lineStyle: { width: i === 0 ? 2.2 : 1.8, type: i === 0 ? 'dashed' : 'solid', color: col }, itemStyle: { color: col } }];
          }),
          '%',
          { dec: 3, zoom: false },
        ),
      ) +
        card(
          'Variance decomposition at 10 days',
          'Share of each bank’s forecast variance explained by Nifty shocks vs its own shocks',
          bars(
            ticksShort,
            [
              ['Nifty 50 shocks', V.fevd.slice(1).map((r) => r[1]), { stack: 'f', itemStyle: { color: '#345ae5' } }],
              ['Own shocks', V.fevd.slice(1).map((r, i) => r[i + 2]), { stack: 'f', itemStyle: { color: '#58c7a8' } }],
              ['Other banks', V.fevd.slice(1).map((r, i) => 100 - r[1] - r[i + 2]), { stack: 'f', itemStyle: { color: '#c4d1df', borderRadius: [4, 4, 0, 0] } }],
            ],
            '%',
          ),
        ),
    ) +
    tableCard(
      'Granger causality tests',
      ['Bank', 'Nifty → bank: F', 'p-value', '', 'Bank → Nifty: F', 'p-value', ''],
      gr.map((r) => [clean(r[0]), fmt(r[1], 3), pv(r[2]), sig(r[2]), fmt(r[3], 3), pv(r[4]), sig(r[4])]),
      'Granger causality asks whether past values of one series help predict another, beyond its own past.',
    ) +
    note(
      `Most of each bank’s risk comes from the market: Nifty shocks explain ${fmt(Math.min(...V.fevd.slice(1).map((r) => r[1])), 0)}–${fmt(Math.max(...V.fevd.slice(1).map((r) => r[1])), 0)}% of the forecast variance. The impulse responses show the effect is <b>immediate and fades within a day or two</b>. ${sigOut.length || sigIn.length ? `Significant lead–lag links: ${[...sigOut.map((b) => b + ' → Nifty'), ...sigIn.map((b) => 'Nifty → ' + b)].join(', ')}.` : 'No bank and the Nifty predict each other at the 5% level.'} VAR works with returns, so it says nothing about long-run price levels; that is the job of VECM.`,
    )
  );
}

// ---------- 7. VECM
function lgVECM() {
  const E = D.ts.vecm,
    S = E.system;
  const yes = E.pairs.filter((r) => r[4]);
  return (
    `<div class="split"><span class="sub">Johansen test and VECM on log prices · constant in the cointegrating relation · lag order by AIC</span></div>` +
    grid(
      metric('Lag order', 'VECM(' + E.lag + ')', E.lag + ' lagged difference' + (E.lag > 1 ? 's' : '') + ' · AIC') +
        metric('Cointegration rank (5%)', E.rank, E.rank ? 'Long-run link found' : 'No long-run link') +
        metric('Rank at 10%', E.rank10, 'Looser significance level') +
        metric('Bank–Nifty pairs cointegrated', yes.length + ' of 4', yes.length ? yes.map((r) => clean(r[0])).join(', ') : 'Johansen, 5% level'),
      'four',
    ) +
    grid(
      tableCard(
        'Johansen trace test · all five prices',
        ['Hypothesis', 'Trace statistic', '5% critical value', 'Reject?'],
        E.trace.map((r) => [r[0], fmt(r[1], 2), fmt(r[2], 2), r[3] ? tag('Yes') : tag('No', 'neutral')]),
        'Start at r ≤ 0. The rank is the first hypothesis that is not rejected.',
      ) +
        tableCard(
          `VECM α and β, rank ${S.used}${E.rank ? '' : ' · illustration only'}`,
          ['Series', 'α per day', 'p-value', 'β (Nifty = 1)'],
          S.alpha.map((r, i) => [nm(r[0]), fmt(r[1], 5), pv(r[r.length - 1]), fmt(S.beta[i][1], 4)]),
          E.rank ? 'α shows how fast each price corrects back to the long-run relation.' : 'The trace test does not support cointegration, so this rank-1 VECM only illustrates how the model is read.',
        ),
    ) +
    tableCard(
      'Johansen test · each bank with the Nifty 50',
      ['Bank', 'Lags', 'Trace (r ≤ 0)', '5% critical', 'Cointegrated', 'Long-run elasticity', 'Bank adjustment α', 'p-value'],
      E.pairs.map((r) => [clean(r[0]), r[1], fmt(r[2], 2), fmt(r[3], 2), r[4] ? tag('Yes') : tag('No', 'neutral'), fmt(r[5], 3), fmt(r[6], 4), pv(r[7])]),
      'Elasticity = % change in the bank price for a 1% permanent change in the Nifty, if the pair were cointegrated. α is the share of a gap closed per day.',
    ) +
    note(
      `VECM is a VAR in differences plus an <b>error-correction term</b> that pulls prices back to a long-run relation. With bank and Nifty prices only, Johansen finds <b>${E.rank ? E.rank + ' cointegrating relation' + (E.rank > 1 ? 's' : '') : 'no cointegrating relation'}</b> at 5% in this window. Johansen needs every price to be I(1) and uses only these variables. The final step, <b>ARDL</b>, also adds USD/INR, allows a mix of I(0) and I(1) series and uses the bounds test, which is why it can still find a weak long-run link for some banks.`,
    )
  );
}
