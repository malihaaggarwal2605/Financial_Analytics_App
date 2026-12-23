const pv = (x) => (x < 0.0001 ? '&lt;0.0001' : fmt(x, 4));
const verdict = (r) =>
  r[2] > r[4]
    ? tag('Evidence')
    : r[2] < r[3]
      ? tag('No evidence', 'neutral')
      : tag('Inconclusive', 'warn');
function ardl() {
  const controls = tabs([
    'Model fit',
    'ADF & bounds',
    'Coefficients & ECM',
    'Diagnostics',
    'Refit model',
  ]);
  if (tab === 4) return controls + fitPanel();
  const m = models[bank],
    b = bounds[bank],
    diag = rows('Diagnostics')[bank];
  const coeff = rows('Coefficients').filter((r) => r[0] === ids[bank]),
    s = logData.map((r, i) => [r[0], r[bank + 1], fit[i][bank + 1]]).filter((r) => r[2] != null);
  const time = column(s, 0),
    res = s.map((r) => r[1] - r[2]);
  const yes = b[2] > b[4],
    ecm = rows('Error Correction')[bank];
  const top =
    `<div class="split"><div class="row">${picker()}${tag('Candidates · Nifty 50 + USD/INR', 'neutral')}</div><span class="sub">Log levels · AIC selection · 4 lags maximum</span></div>` +
    grid(
      metric(
        'Selected order',
        m[1],
        m[1] === '(1, 1)' ? 'USD/INR omitted by AIC' : 'Bank, Nifty 50, USD/INR',
      ) +
        metric('In-sample RMSE', fmt(diag[9], 5), m[5] + ' fitted observations') +
        metric('Bounds F-statistic', tiny(b[2]), verdict(b)) +
        metric(
          'Adjustment term',
          tiny(ecm[2]),
          yes ? 'Change per trading day' : 'Cointegration unconfirmed',
        ),
      'four',
    );
  let body;
  if (tab === 0) {
    const transform = (v) => (priceMode ? Math.exp(v) : v);
    const mean = avg(column(s, 1)),
      r2 = 1 - sum(res.map((x) => x * x)) / sum(s.map((r) => (r[1] - mean) ** 2));
    body =
      card(
        'Actual and fitted prices · ' + banks[bank],
        priceMode ? 'Exponentiated fitted log values in rupees' : 'Natural log of adjusted closing price',
        line(
          time,
          [
            ['Actual', s.map((r) => transform(r[1]))],
            ['Fitted', s.map((r) => transform(r[2])), { lineStyle: { width: 1.7, type: 'dashed' } }],
          ],
          '',
          { colors: ['#2b58cb', '#e78527'], dec: priceMode ? 2 : 5 },
        ),
        seg(['Log price', '₹ price'], priceMode, 'priceMode'),
      ) +
      note(
        `The fit uses observed lagged prices and contemporaneous inputs. The centred R² calculated from these fitted rows is <b>${fmt(r2, 5)}</b>. The workbook reports ${fmt(m[4], 7)} using its model convention. Neither value measures out-of-sample forecasting performance.`,
      ) +
      tableCard(
        'Model selection',
        ['Bank', 'ARDL order', 'AIC', 'BIC', 'Workbook R²', 'Fitted rows'],
        models.map((r) => [clean(r[0]), r[1], fmt(r[2]), fmt(r[3]), fmt(r[4], 8), r[5]]),
        'AIC selects lag combinations separately for each bank. Four initial observations are held back.',
        T['Model Selection'],
      ) +
      card(
        'Market variables',
        'Rebased to 100 on the first common date',
        line(
          column(logData, 0),
          [banks[bank], 'Nifty 50', 'USD/INR'].map((x, i) => {
            const j = [bank + 1, 5, 6][i];
            return [x, logData.map((r) => 100 * Math.exp(r[j] - logData[0][j]))];
          }),
        ),
      );
  } else if (tab === 1) {
    const boundsPlot = plot(
      {
        grid: { left: 86, right: 36, bottom: 35, top: 24 },
        xAxis: { ...axis(), type: 'value', max: 7 },
        yAxis: {
          type: 'category',
          data: ticksShort,
          inverse: true,
          axisLine: { show: false },
          axisTick: { show: false },
        },
        tooltip: { formatter: (p) => `${p.name} · F = ${tiny(p.value)}` },
        series: [
          {
            type: 'bar',
            barWidth: 20,
            label: { show: true, position: 'right', formatter: (p) => fmt(p.value, 3) },
            data: bounds.map((r) => ({
              value: r[2],
              itemStyle: {
                color: r[2] > r[4] ? '#008d74' : r[2] < r[3] ? '#8296b9' : '#e4a033',
                borderRadius: [0, 5, 5, 0],
              },
            })),
            markArea: {
              silent: true,
              itemStyle: { color: '#efb94b21' },
              data: [[{ xAxis: b[3] }, { xAxis: b[4] }]],
            },
            markLine: {
              symbol: 'none',
              silent: true,
              label: { formatter: (p) => fmt(p.data.xAxis, 3) },
              lineStyle: { color: '#586277' },
              data: [{ xAxis: b[3] }, { xAxis: b[4] }],
            },
          },
        ],
      },
      245,
    );
    body =
      card(
        'Bounds test for cointegration',
        'Case 3 · the shaded interval is inconclusive at 5%',
        boundsPlot +
          note(
            `<b>${banks[bank]}</b> has F = ${tiny(b[2])}, ${yes ? 'above the upper bound. The data support a long-run relationship.' : b[2] < b[3] ? 'below the lower bound. The test does not establish a long-run relationship.' : 'inside the bounds. The evidence is inconclusive.'}${year === 5 && bank === 0 ? ' The margin is only ' + tiny(b[2] - b[4]) + ', so the conclusion is sensitive to specification.' : ''}`,
            !yes,
          ),
      ) +
      tableCard(
        'Bounds decisions',
        ['Bank', 'UECM order', 'F statistic', 'Lower 5%', 'Upper 5%', 'Decision'],
        bounds.map((r) => [clean(r[0]), r[1], tiny(r[2]), tiny(r[3]), tiny(r[4]), verdict(r)]),
        'The UECM includes at least one lag of each macro variable. Its order can differ from the selected ARDL.',
        T['Bounds Test'],
      ) +
      tableCard(
        'Augmented Dickey–Fuller tests',
        ['Series', 'ADF statistic', 'p-value', 'Stationary at 5%', 'Lags'],
        rows('ADF Tests').map((r) => [
          clean(r[0]),
          tiny(r[1]),
          pv(r[2]),
          tag(r[3], r[3] === 'Yes' ? '' : 'neutral'),
          r[4],
        ]),
        'All six series reject a unit root after first differencing. Delta denotes the first difference of a log series.',
        T['ADF Tests'],
      );
  } else if (tab === 2) {
    const sig = coeff.filter((r) => r[5] < 0.05 && r[1] !== 'const').map((r) => clean(r[1]));
    body =
      tableCard(
        'ARDL coefficients · ' + banks[bank],
        ['Variable', 'Estimate', 'Std error', 't statistic', 'p-value', 'Significant'],
        coeff.map((r) => [
          clean(r[1]),
          tiny(r[2]),
          tiny(r[3]),
          tiny(r[4]),
          pv(r[5]),
          tag(r[6], r[6] === 'Yes' ? '' : 'neutral'),
        ]),
        'L0 is the current observation. L1 refers to the previous aligned trading date.',
        [T.Coefficients[0], ...coeff],
      ) +
      note(
        `<b>Significant terms at 5%</b> include ${sig.join(', ')}. These are conditional associations. Correlated lags can carry opposite signs.`,
      ) +
      tableCard(
        'Long-run estimates',
        ['Bank', 'Variable', 'Coefficient', 'Interpretation'],
        rows('Long Run').map((r) => [
          clean(r[0]),
          r[1],
          typeof r[2] === 'number' ? tiny(r[2]) : r[2],
          r[3] === 'Yes' ? tag('Supported') : tag('Withhold', 'neutral'),
        ]),
        'Sum of distributed lag coefficients divided by one minus the sum of bank autoregressive coefficients.',
        T['Long Run'],
      ) +
      tableCard(
        'Error correction',
        ['Bank', 'Order', 'Adjustment', 'p-value', 'Bounds test'],
        rows('Error Correction').map((r, i) => [
          clean(r[0]),
          r[1],
          tiny(r[2]),
          pv(r[3]),
          verdict(bounds[i]),
        ]),
        'Adjustment comes from the unrestricted error correction model.',
        T['Error Correction'],
      ) +
      note(
        yes
          ? `For ${banks[bank]}, the estimated daily adjustment closes approximately ${pct(-ecm[2])} of the previous imbalance, holding the other terms fixed.`
          : `For ${banks[bank]}, the bounds test does not confirm cointegration. Avoid interpreting the adjustment term or the long-run estimates as equilibrium effects.`,
        !yes,
      );
  } else {
    const tests = [
      ['Ljung–Box · 10 lags', 2, 'serial correlation'],
      ['ARCH LM · 5 lags', 3, 'changing conditional variance'],
      ['Jarque–Bera', 4, 'non-normal residuals'],
      ['CUSUM', 8, 'parameter instability'],
    ];
    body =
      card(
        'Residuals · ' + banks[bank],
        'Actual log price minus fitted log price',
        line(time, [['Residual', res, { areaStyle: { color: gradient(pal[0]) } }]], '', {
          dec: 5,
          height: 256,
        }),
      ) +
      grid(
        tableCard(
          'Residual tests',
          ['Test', 'p-value', 'Finding at 5%'],
          tests.map(([name, j, detail]) => [
            name,
            pv(diag[j]),
            diag[j] < 0.05 ? tag('Evidence of ' + detail, 'warn') : tag('No rejection', 'neutral'),
          ]),
          banks[bank],
        ) +
          card(
            'Fit diagnostics',
            banks[bank],
            table(
              ['Measure', 'Result'],
              [
                ['Durbin–Watson', tiny(diag[7])],
                ['Residual skewness', tiny(diag[5])],
                ['Residual kurtosis', tiny(diag[6])],
                ['Mean absolute error', fmt(diag[10], 6)],
                ['Largest absolute error', diag[11]],
              ],
            ),
          ),
      ) +
      note(
        'Jarque–Bera rejects residual normality for all four banks. Extreme daily changes can make conventional model inference less reliable.',
        true,
      ) +
      rawTable('Diagnostics', 'Full results for all four banks.') +
      `<details><summary>Original statsmodels output · ${year}Y</summary><pre>${esc(D.summary)}</pre></details>`;
  }
  return controls + top + body;
}
