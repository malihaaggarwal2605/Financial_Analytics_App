function heatmap() {
  const data = rows('Correlation').flatMap((r, i) => r.slice(1).map((v, j) => [j, i, v]));
  return plot(
    {
      grid: { left: 70, top: 15, right: 10, bottom: 44 },
      xAxis: { type: 'category', data: ticksShort, axisLabel: { interval: 0, fontSize: 10, rotate: 20 } },
      yAxis: { type: 'category', data: ticksShort, inverse: true, axisLabel: { fontSize: 10 } },
      visualMap: {
        min: 0,
        max: 1,
        show: false,
        inRange: { color: ['#fafcff', '#b2e6da', '#459caa', '#194b75'] },
      },
      tooltip: {
        formatter: (p) => `${banks[p.value[0]]} × ${banks[p.value[1]]}<br>r = ${tiny(p.value[2])}`,
      },
      series: [
        {
          type: 'heatmap',
          data: data.map((v) => ({ value: v, label: { color: v[2] > 0.6 ? 'white' : '#082442' } })),
          label: { show: true, fontWeight: 750, formatter: (p) => fmt(p.value[2]) },
          itemStyle: { borderWidth: 3, borderColor: 'white', borderRadius: 8 },
        },
      ],
    },
    285,
  );
}
function pairPlot() {
  const pair = returns.map((r) => [r[bank + 1] * 100, r[other + 1] * 100]),
    x = column(pair, 0),
    y = column(pair, 1);
  const mx = avg(x),
    my = avg(y),
    slope = sum(pair.map(([a, b]) => (a - mx) * (b - my))) / sum(x.map((a) => (a - mx) ** 2));
  const ax = {
    ...axis(),
    type: 'value',
    scale: true,
    axisLabel: { ...axis().axisLabel, formatter: (v) => v + '%' },
  };
  return plot(
    {
      grid: { left: 52, top: 16, right: 18, bottom: 34 },
      xAxis: ax,
      yAxis: ax,
      tooltip: {
        formatter: (p) =>
          `${returns[p.dataIndex][0]}<br>${ticksShort[bank]} ${fmt(p.value[0])}%<br>${ticksShort[other]} ${fmt(p.value[1])}%`,
      },
      series: [
        { type: 'scatter', data: pair, symbolSize: 5, itemStyle: { opacity: 0.48 } },
        {
          type: 'line',
          silent: true,
          data: [Math.min(...x), Math.max(...x)].map((a) => [a, my + slope * (a - mx)]),
          showSymbol: false,
          lineStyle: { color: '#e9714b' },
        },
      ],
    },
    250,
  );
}
function quantile(arr, f) {
  const at = f * (arr.length - 1),
    i = Math.floor(at);
  return arr[i] + (arr[Math.ceil(at)] - arr[i]) * (at - i);
}
function boxPlot() {
  const boxes = [],
    outliers = [];
  banks.forEach((_, i) => {
    const sorted = pctCol(returns, i + 1).sort((a, b) => a - b),
      [a, b, c] = [0.25, 0.5, 0.75].map((f) => quantile(sorted, f)),
      gap = 1.5 * (c - a);
    const inner = sorted.filter((v) => v >= a - gap && v <= c + gap);
    boxes.push([inner[0], a, b, c, last(inner)]);
    sorted.filter((v) => v < inner[0] || v > last(inner)).forEach((v) => outliers.push([i, v]));
  });
  return plot(
    {
      grid: { left: 55, right: 15, top: 15, bottom: 30 },
      xAxis: { type: 'category', data: ticksShort },
      yAxis: { ...axis(), type: 'value', axisLabel: { formatter: (v) => v + '%' } },
      series: [
        {
          name: 'Distribution',
          type: 'boxplot',
          data: boxes,
          itemStyle: { color: '#b1c8ff', borderColor: pal[0] },
          tooltip: {
            formatter: (p) =>
              banks[p.dataIndex] +
              '<br>' +
              ['Low', 'Q1', 'Median', 'Q3', 'High']
                .map((k, i) => k + ' ' + fmt(boxes[p.dataIndex][i]) + '%')
                .join('<br>'),
          },
        },
        {
          name: 'Outlier',
          type: 'scatter',
          symbolSize: 5,
          data: outliers,
          itemStyle: { color: '#c6355c' },
          tooltip: { formatter: (p) => banks[p.value[0]] + '<br>' + fmt(p.value[1]) + '%' },
        },
      ],
    },
    274,
  );
}
function sma(a, n) {
  let total = 0;
  return a.map((v, i) => {
    total += v - (i >= n ? a[i - n] : 0);
    return i + 1 < n ? null : total / n;
  });
}
function market() {
  if (bank === other) other = (bank + 1) % 4;
  const c = column(prices, bank + 1),
    v = pctCol(returns, bank + 1);
  const alt = `<select aria-label="Second bank" onchange="other=+value;render(true)">${banks.map((b, i) => (i === bank ? '' : `<option value="${i}" ${i === other ? 'selected' : ''}>${b}</option>`)).join('')}</select>`;
  return (
    card(
      'Moving averages · ' + banks[bank],
      'Adjusted prices in ₹ · 20 and 50 trading days',
      line(
        dates,
        [
          ['Close', c],
          ['SMA 20', sma(c, 20)],
          ['SMA 50', sma(c, 50)],
        ],
        '',
        { colors: ['#243b53', '#427bfa', '#e58436'] },
      ),
      picker(),
    ) +
    card(
      'Daily returns',
      banks[bank] + ' · ' + returns.length + ' observations',
      line(
        dates.slice(1),
        [
          [
            banks[bank],
            v,
            { type: 'bar', itemStyle: { color: (p) => (p.value < 0 ? '#d74f68' : '#09977d') } },
          ],
        ],
        '%',
        { height: 246 },
      ),
      picker(),
    ) +
    grid(
      card(
        'Correlation matrix',
        'Pearson correlation of daily returns',
        heatmap() +
          note(
            `The lowest correlation is between RBL and HDFC (${fmt(rows('Correlation')[0][4])}). All six bank pairs are positively correlated.`,
          ),
      ) +
        card(
          'Pair analysis',
          'First bank on the horizontal axis · fitted line in orange',
          `<div class="row" style="margin-top:10px">${picker()}${alt}</div>` +
            pairPlot() +
            `<b>r = ${tiny(rows('Correlation')[bank][other + 1])}</b> &nbsp; · &nbsp; ${D.pairs[bank][other] < 0.0001 ? 'p &lt; 0.0001' : 'p = ' + tiny(D.pairs[bank][other])}`,
        ),
    ) +
    marketTable() +
    rawTable('Covariance (annual)', 'Sample covariance of simple returns scaled by 252.') +
    grid(
      card(
        'Daily return distribution',
        'Whiskers extend to the furthest observations within 1.5 × IQR.',
        boxPlot(),
      ) + rawTable('Distribution Stats', 'Daily means and deviations are shown in decimals.'),
    )
  );
}
function randomSearch() {
  const weights = column(rows('Random Opt Weights'), 1),
    sample = rows('Random Frontier');
  const best = D.cloud.reduce((a, b) => (a[0] - a[1] < b[0] - b[1] ? a : b));
  return (
    `<div class="split">${seg(['Risk & reward', 'Concentration', 'Sample frontier'], examples, 'examples')}${tag('Seed 123', 'neutral')}</div>` +
    grid(
      card(
        ['Risk and reward', 'Portfolio concentration', 'Sampled efficient frontier'][examples],
        examples === 2
          ? '1,500 new draws · 20 retained frontier points'
          : '10,000 long-only portfolios · daily percentages',
        frontier(true),
      ) +
        card(
          'Random-search optimum',
          'Lowest daily volatility minus daily mean',
          allocation(weights) +
            note(
              `Daily mean <b>${fmt(best[1], 4)}%</b> and daily risk <b>${fmt(best[0], 4)}%</b>. This objective favours low volatility. The Sharpe objective uses excess return per unit of risk.`,
            ),
        ),
      'wide',
    ) +
    note(
      'HHI adds the squared portfolio weights. Equal weights give 0.25 and a single bank gives 1. The sampled frontier uses a second set of draws, so the optimum from the first set can lie off the line.',
    ) +
    card(
      'Weights along the sampled frontier',
      'Each point is a portfolio ordered by daily volatility.',
      line(
        sample.map((x) => fmt(x[4] * 100, 3) + '%'),
        banks.map((b, i) => [b, pctCol(sample, i), { stack: 'weights', areaStyle: { opacity: 0.82 } }]),
        '%',
        { min: 0, max: 100, zoom: false },
      ),
    ) +
    rawTable('Random Frontier', 'Daily risk, mean and bank weights in decimals.')
  );
}
function portfolio() {
  return (
    tabs(['Optimisation', 'Portfolio builder', 'Downside risk', 'Market analysis', 'Random search']) +
    [optimisation, builder, riskPane, market, randomSearch][tab]()
  );
}
