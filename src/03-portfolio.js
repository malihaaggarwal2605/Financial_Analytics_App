const portNames = ['Equal weight', 'Minimum variance', 'Maximum Sharpe'];
function frontier(random = false) {
  const axisBase = axis();
  const scale = random ? 1 : Math.sqrt(252),
    factor = random ? 1 : 252;
  const xy = (risk, ret) =>
    random ? [(100 * risk) / Math.sqrt(252), (100 * ret) / 252] : [100 * risk, 100 * ret];
  const data = examples === 2 && random ? D.sample : D.cloud;
  const points = random
    ? data
    : data.map(([sd, r]) => [sd * scale, r * factor, (r * factor - 6.5) / (sd * scale)]);
  const best = ports[2],
    optimum = D.cloud.reduce((a, b) => (a[0] - a[1] < b[0] - b[1] ? a : b));
  const frontierPts = random
    ? rows('Random Frontier').map((r) => [r[4] * 100, r[5] * 100])
    : rows('Efficient Frontier').map((r) => [100 * r[0], 100 * r[1]]);
  const series = [
    {
      name: 'Candidates',
      type: 'scatter',
      data: points,
      symbolSize: 4,
      itemStyle: { opacity: 0.42, color: '#82a5db' },
    },
    {
      name: 'Frontier',
      type: 'line',
      showSymbol: random,
      symbolSize: 5,
      data: frontierPts,
      lineStyle: { width: 3 },
      itemStyle: { color: '#0f3581' },
    },
    {
      name: 'Banks',
      type: 'scatter',
      symbol: 'diamond',
      symbolSize: 13,
      data: assets.map((r, i) => ({ value: xy(r[2], r[1]), name: banks[i] })),
      itemStyle: { color: '#152f47', opacity: 1 },
    },
  ];
  if (random)
    series.push({
      name: 'Random optimum',
      type: 'scatter',
      symbolSize: 15,
      data: [optimum],
      itemStyle: { color: '#e55439', opacity: 1 },
    });
  else {
    const x = 100 * Math.max(...assets.map((r) => r[2]));
    series.push({
      name: 'Capital allocation',
      type: 'line',
      data: [
        [0, 6.5],
        [x, 6.5 + x * best[3]],
      ],
      showSymbol: false,
      lineStyle: { color: '#009d71', type: 'dashed' },
    });
    ports
      .slice(0, 3)
      .forEach((r, i) =>
        series.push({
          name: portNames[i],
          type: 'scatter',
          symbolSize: 16,
          data: [xy(r[2], r[1])],
          itemStyle: {
            color: ['#dd8a21', '#d43c60', '#00916f'][i],
            borderColor: '#fff',
            borderWidth: 2,
            opacity: 1,
          },
        }),
      );
  }
  const colorScale = !random || examples === 1;
  const valueAxis = (name, offset) => ({
    ...axisBase,
    type: 'value',
    scale: true,
    name,
    nameLocation: 'middle',
    nameGap: offset,
    nameTextStyle: { color: labelColor, fontWeight: 650 },
    axisLabel: { ...axisBase.axisLabel, formatter: (v) => +v.toFixed(3) + '%' },
  });
  return plot(
    {
      legend: legend(),
      grid: { left: 73, right: 24, top: 56, bottom: colorScale ? 95 : 50 },
      xAxis: valueAxis(random ? 'Daily volatility' : 'Annualised volatility', 31),
      yAxis: valueAxis(random ? 'Daily mean' : 'Annualised mean', 52),
      tooltip: {
        formatter: (p) =>
          `${p.seriesName === 'Banks' ? p.name : p.seriesName}<br>Risk ${fmt(p.value[0], 3)}%<br>Return ${fmt(p.value[1], 3)}%${p.value.length > 2 ? '<br>' + (random ? 'HHI ' : 'Sharpe ') + fmt(p.value[2], 3) : ''}`,
      },
      visualMap: colorScale
        ? {
            dimension: 2,
            seriesIndex: 0,
            min: random ? 0.25 : Math.floor(Math.min(...assets.map((a) => a[3])) * 10) / 10,
            max: random ? 1 : best[3],
            orient: 'horizontal',
            left: 'center',
            bottom: 3,
            itemWidth: 9,
            itemHeight: 110,
            text: random ? ['High HHI', 'Low HHI'] : ['High Sharpe', 'Low Sharpe'],
            inRange: { color: ['#8347be', '#4377e4', '#0fa792', '#d8bb40'] },
          }
        : undefined,
      series,
    },
    407,
  );
}
function optimisation() {
  const p = ports[selected],
    w = p.slice(4);
  const summary = grid(
    metric('Annualised mean', pct(p[1]), 'Arithmetic return') +
      metric('Annualised volatility', pct(p[2]), 'Sample standard deviation') +
      metric('Sharpe ratio', fmt(p[3], 4), 'Risk-free rate of 6.5%') +
      metric('Maximum drawdown', pct(risk[4 + selected][4]), 'Largest peak-to-trough loss'),
    'four',
  );
  const story =
    selected === 0
      ? 'An equal split sets a simple benchmark for both optimised portfolios.'
      : selected === 1
        ? `The model assigns its largest weight to HDFC Bank (${fmt(w[3])}%), the least volatile bank in this window.`
        : year === 1
          ? 'RBL Bank takes the entire allocation. This result is sensitive to the estimation window and leaves no diversification across banks.'
          : 'Axis and RBL account for the entire allocation. The other two stocks receive zero weight at the 6.5% risk-free rate.';
  return (
    `<div class="split">${seg(portNames, selected, 'selected')}${button('Build a portfolio', "go('portfolio',1)", 'action primary', 'pie')}</div>` +
    summary +
    grid(
      card(
        'Efficient frontier',
        `Annualised risk and return · ${rows('Efficient Frontier').length} saved targets · 10,000 portfolios`,
        frontier(),
      ) + card('Capital allocation', portNames[selected], allocation(w) + note(story)),
      'wide',
    ) +
    tableCard(
      'Portfolio comparison',
      ['Portfolio', 'Ann. mean', 'Ann. risk', 'Sharpe', ...ticksShort.map((x) => x + ' %')],
      ports.map((r) => [
        clean(r[0]),
        pct(r[1]),
        pct(r[2]),
        fmt(r[3], 4),
        ...r.slice(4).map((x) => fmt(x)),
      ]),
      'The last row allows short selling. Weights are percentages of net capital.',
      T.Portfolios,
    ) +
    grid(
      card(
        'Long-only weights',
        'Every portfolio totals 100%.',
        bars(
          portNames,
          banks.map((b, i) => [
            b,
            ports.slice(0, 3).map((r) => r[4 + i]),
            { stack: 'all', itemStyle: { borderRadius: 0 } },
          ]),
        ),
      ) +
        card(
          'Unconstrained tangency',
          'Negative weights represent short positions.',
          bars(ticksShort, [
            [
              'Signed allocation',
              ports[3]
                .slice(4)
                .map((x) => ({ value: x, itemStyle: { color: x < 0 ? '#cc4365' : '#3974eb' } })),
            ],
          ]) +
            note(
              `Gross exposure is ${fmt(sum(ports[3].slice(4).map(Math.abs)))}% of net capital. The model assumes unrestricted borrowing and short selling.`,
              true,
            ),
        ),
    )
  );
}
function mathStats(x) {
  const mean = avg(x),
    sd = Math.sqrt(sum(x.map((t) => (t - mean) ** 2)) / (x.length - 1));
  let balance = 1,
    high = 1;
  const wealth = x.map((v) => (balance *= 1 + v)),
    dd = wealth.map((v) => v / (high = Math.max(high, v)) - 1);
  return { mean, sd, wealth, dd, vol: sd * Math.sqrt(252), mdd: Math.min(...dd), total: balance - 1 };
}
// Solve small positive definite systems using partial pivoting.
function solve(a, b) {
  const m = a.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < m.length; i++) {
    let pivot = i;
    for (let j = i + 1; j < m.length; j++) if (Math.abs(m[j][i]) > Math.abs(m[pivot][i])) pivot = j;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    const k = m[i][i];
    if (Math.abs(k) < 1e-14) return null;
    m[i] = m[i].map((x) => x / k);
    m.forEach((r, j) => {
      if (j !== i) m[j] = r.map((x, h) => x - r[i] * m[i][h]);
    });
  }
  return m.map(last);
}
function tangency(rate) {
  let best = -Infinity,
    res;
  const mu = assets.map((r) => r[1] - rate),
    cov = rows('Covariance (annual)').map((r) => r.slice(1));
  for (let mask = 1; mask < 16; mask++) {
    let active = [0, 1, 2, 3].filter((i) => mask & (1 << i));
    const x = solve(
      active.map((i) => active.map((j) => cov[i][j])),
      active.map((i) => mu[i]),
    );
    if (!x || Math.abs(sum(x)) < 1e-12) continue;
    const w = x.map((a) => a / sum(x));
    if (w.some((a) => a < -1e-10)) continue;
    const p = mu.map((_, i) => (active.includes(i) ? w[active.indexOf(i)] : 0));
    const s =
      sum(p.map((a, i) => a * mu[i])) /
      Math.sqrt(sum(p.map((a, i) => a * sum(p.map((b, j) => b * cov[i][j])))));
    if (s > best) {
      best = s;
      res = p.map((v) => 100 * Math.max(0, v));
    }
  }
  return res;
}
function preset(i) {
  weights = i === 2 ? tangency(rf / 100) : ports[i].slice(4);
  render(true);
}
function customCalc() {
  const total = sum(weights);
  if (!total) return null;
  const w = weights.map((a) => a / total);
  const x = returns.map((r) => sum(w.map((v, i) => v * r[i + 1])));
  const s = mathStats(x);
  return { ...s, w, sharpe: (252 * s.mean - rf / 100) / s.vol };
}
function builder() {
  const controls = banks
    .map(
      (b, i) =>
        `<label for="w${i}" class="split"><span>${dot(pal[i])}${b}</span><b id="wv${i}">${fmt(weights[i], 1)}</b></label><input id="w${i}" type="range" min="0" max="100" step="0.01" value="${weights[i]}" oninput="weights[${i}]=+value;this.previousElementSibling.lastElementChild.textContent=fmt(+value,1)" onchange="render(true)">`,
    )
    .join('');
  const fields = card(
    'Allocation inputs',
    'Move the sliders to set relative weights.',
    `<div class="divider"></div>${controls}<div class="split"><label for="capital">Initial capital (₹)</label><input id="capital" type="number" min="1" max="1000000000" value="${capital}" onchange="capital=Math.max(1,Math.min(1e9,Math.round(+value)));render(true)"></div><br><div class="split"><label for="rate">Risk-free rate (%)</label><input id="rate" type="number" min="0" max="15" step=".1" value="${rf}" onchange="rf=Math.min(15,Math.max(0,+value));render(true)"></div>` +
      note(
        'Weights are scaled to 100%. Changing the rate updates the Sharpe ratio. Click Max Sharpe to optimise again.',
      ),
  );
  const c = customCalc();
  const toolbar = `<div class="row"><b>Load weights</b>${['Equal weight', 'Min variance', 'Max Sharpe'].map((v, i) => button(v, `preset(${i})`)).join('')}${button('Reset', 'rf=6.5;capital=100000;preset(0)', 'link', 'reset')}</div>`;
  if (!c)
    return (
      toolbar +
      grid(
        card('No allocation', '', note('Choose a preset or increase at least one weight.', true)) +
          fields,
        'wide',
      )
    );
  const output = card(
    'Portfolio value',
    `Daily rebalancing · ${cash(capital)} starting capital · before costs`,
    line(
      dates,
      [
        [
          'Custom',
          [capital, ...c.wealth.map((x) => capital * x)],
          { areaStyle: { color: gradient(pal[0]) } },
        ],
        ['Equal weight', [capital, ...rows('Cumulative Returns').map((r) => capital * (1 + r[5]))]],
      ],
      '',
      { dec: 0, height: 260 },
    ) +
      `<div class="split"><span>Final value</span><b class="big">${cash(capital * last(c.wealth))}</b></div>` +
      note(
        `The portfolio ${c.total >= 0 ? 'gained' : 'lost'} ${cash(Math.abs(capital * c.total))} over the window. The worst decline from a prior peak was ${pct(c.mdd)}.`,
      ),
  );
  return (
    toolbar +
    grid(
      metric('Total return', delta(c.total), 'Compounded') +
        metric('Annualised mean', pct(252 * c.mean)) +
        metric('Annualised risk', pct(c.vol)) +
        metric('Sharpe ratio', fmt(c.sharpe, 4), `${fmt(rf)}% risk-free rate`),
      'four',
    ) +
    grid(output + fields, 'wide') +
    tableCard(
      'Capital split',
      ['Bank', 'Weight', 'Initial allocation'],
      banks.map((b, i) => [b, pct(c.w[i]), cash(capital * c.w[i])]),
      'The selected weights apply to the whole window. Historical optimisation uses the same sample as the performance chart.',
    ) +
    `<details><summary>Daily portfolio values</summary>${tableCard(
      'Custom daily values',
      ['Date', 'Value (INR)', 'Drawdown'],
      returns.map((r, i) => [r[0], fmt(c.wealth[i] * capital), pct(c.dd[i])]),
    )}</details>`
  );
}
function riskPane() {
  const names = [...banks, ...portNames];
  return (
    card(
      'Cumulative returns',
      'Compounded from daily returns. Select legend entries to isolate a series.',
      line(
        dates.slice(1),
        names.map((b, i) => [b, pctCol(rows('Cumulative Returns'), i + 1)]),
        '%',
      ),
    ) +
    card(
      'Drawdowns',
      'Percentage below the previous high. The submitted series begins on the first return date.',
      line(
        dates.slice(1),
        names.map((b, i) => [b, pctCol(rows('Drawdowns'), i + 1)]),
        '%',
      ),
    ) +
    tableCard(
      'Downside risk',
      [
        'Asset or portfolio',
        'Daily VaR 95%',
        'Daily ES 95%',
        'Annual risk',
        'Max drawdown',
        'Total return',
      ],
      risk.map((r) => [clean(r[0]), ...r.slice(1).map((v) => pct(v))]),
      'VaR is the historical 5th percentile loss. Expected shortfall averages losses at or beyond that cutoff.',
      T['Downside Risk'],
    ) +
    note(
      `For minimum variance, the daily loss threshold was ${pct(risk[5][1])}. On days in that tail the average loss was ${pct(risk[5][2])}.`,
    ) +
    tableCard(
      'Downside measures',
      ['Measure', ...banks],
      rows('Downside Table').map((r) => [r[0], ...r.slice(1).map((v) => pct(v, 3))]),
      'The notebook reports drawdown magnitude here. Modified estimates use the Cornish–Fisher adjustment.',
      T['Downside Table'],
    )
  );
}
