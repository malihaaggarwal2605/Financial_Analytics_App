function compare() {
  const a = DB[1].t,
    b = DB[5].t;
  const p1 = a.Portfolios[3],
    p5 = b.Portfolios[3],
    s1 = a.Summary.slice(1),
    s5 = b.Summary.slice(1);
  return (
    grid(
      card(
        '1 year · Maximum Sharpe',
        '19 Dec 2025 – 18 Dec 2026',
        allocation(p1.slice(4)) + note(`Sharpe ${tiny(p1[3])} · ${pct(p1[1])} annualised mean`),
      ) +
        card(
          '5 years · Maximum Sharpe',
          '20 Dec 2021 – 18 Dec 2026',
          allocation(p5.slice(4)) + note(`Sharpe ${tiny(p5[3])} · ${pct(p5[1])} annualised mean`),
        ),
    ) +
    note(
      'The one-year solution puts all capital into RBL. The five-year solution adds Axis and reduces annualised volatility by ' +
        fmt((p1[2] - p5[2]) * 100) +
        ' percentage points. These overlapping samples show sensitivity to the estimation period.',
    ) +
    tableCard(
      'Portfolio comparison by horizon',
      ['Portfolio', '1Y mean', '5Y mean', '1Y risk', '5Y risk', '1Y Sharpe', '5Y Sharpe'],
      portNames.map((v, i) => {
        const x = a.Portfolios[i + 1],
          y = b.Portfolios[i + 1];
        return [v, pct(x[1]), pct(y[1]), pct(x[2]), pct(y[2]), tiny(x[3]), tiny(y[3])];
      }),
      'Returns and risk are annualised.',
    ) +
    tableCard(
      'Bounds test by horizon',
      ['Bank', '1Y F', '1Y conclusion', '5Y F', '5Y conclusion'],
      banks.map((v, i) => {
        const x = a['Bounds Test'][i + 1],
          y = b['Bounds Test'][i + 1];
        return [v, tiny(x[2]), verdict(x), tiny(y[2]), verdict(y)];
      }),
      'The five-year sample clears the 5% upper bound for RBL and Axis.',
    ) +
    card(
      'Filtered return minus buy and hold',
      'Percentage points over each full window · project settings, zero fees',
      bars(
        ticksShort,
        [
          ['1 year', s1.map((r) => r[8])],
          ['5 years', s5.map((r) => r[8])],
        ],
        ' pp',
      ),
    ) +
    tableCard(
      'Strategy B by horizon',
      ['Bank', '1Y passive', '1Y filtered', '1Y trades', '5Y passive', '5Y filtered', '5Y trades'],
      banks.map((v, i) => [
        v,
        ...[s1[i], s5[i]].flatMap((r) => [fmt(r[6]) + '%', fmt(r[7]) + '%', r[3]]),
      ]),
      'Total returns have different holding periods. Compare strategies within each horizon.',
    ) +
    note(
      'HDFC beat the passive benchmark in both windows under Strategy B. Axis trailed in both. RBL and IDFC First changed sides as the window expanded.',
    )
  );
}
function downloadBook(i) {
  const f = Object.keys(D.files)[i];
  binary(f, D.files[f], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function library() {
  const files = Object.keys(D.files),
    keys = Object.keys(T),
    figures = Object.keys(D.charts);
  let key = keys[dataKey],
    fig = figures[chartKey];
  const downloads = grid(
    files
      .map((f, i) =>
        card(
          ['Portfolio optimisation', 'ARDL analysis', 'Algorithmic trading'][i],
          `${[14, 10, 7][i]} worksheets · ${year}Y`,
          `<div class="divider"></div>` +
            button('Download Excel', `downloadBook(${i})`, 'action', 'download'),
        ),
      )
      .join(''),
    'three',
  );
  const tableView = () =>
    `<div class="split"><label>Workbook table &nbsp; ${dropdown('Workbook table', keys.map(clean), dataKey, 'dataKey')}</label>${tag(T[key].length - 1 + ' rows', 'neutral')}</div>` +
    rawTable(
      key,
      'CSV exports include the full source precision stored in the browser. Rates in the portfolio workbook use decimal fractions unless marked %.',
    );
  const figureView = () =>
    card(
      clean(fig),
      'Original notebook image · ' + (chartKey + 1) + ' of ' + figures.length,
      `<div class="row" style="margin-top:15px">${dropdown('Original figure', figures.map(clean), chartKey, 'chartKey')}${button('Previous', `chartKey=(chartKey+22)%23;render(true)`)}${button('Next', `chartKey=(chartKey+1)%23;render(true)`)}</div>` +
        (fig.includes('Portfolio_Weights')
          ? note(
              'The original plot clips short positions. Use Portfolio → Optimisation for signed weights.',
              true,
            )
          : '') +
        `<img class="original" alt="${clean(fig)}" src="data:image/webp;base64,${D.charts[fig]}">`,
      button(
        'WebP',
        `binary('${fig}_${year}Y.webp',D.charts['${fig}'],'image/webp')`,
        'action',
        'download',
      ),
    );
  return (
    downloads +
    tabs(['Source tables', 'Original charts', 'Model summaries', 'Methods']) +
    [
      tableView,
      figureView,
      () =>
        card(
          'ARDL and UECM summaries',
          'Unedited notebook text · four banks',
          `<pre>${esc(D.summary)}</pre>`,
          button('TXT', `saveFile('ARDL_${year}Y.txt',D.summary)`, 'action', 'download'),
        ),
      () => card('Research methods', 'Project assumptions and interpretation', methodContent()),
    ][tab]()
  );
}
function methodContent() {
  return (
    `<div class="steps">` +
    [
      [
        'Market data',
        'The group used Yahoo Finance adjusted daily closes for four NSE bank stocks. The project ends on 18 December 2026. The 1Y and 5Y windows contain 246 and 1,236 trading dates. Aligning the Nifty 50 and USD/INR leaves 244 and 1,231 observations. All data on this site are saved snapshots.',
      ],
      [
        'Portfolio optimisation',
        'The mean and covariance of daily simple returns are multiplied by 252. Risk is the square root of portfolio variance. The Python notebooks use SLSQP for non-negative weights summing to one. The interactive builder solves the tangency problem over the possible subsets of four banks.',
      ],
      [
        'Returns and risk',
        'Portfolio returns assume constant target weights with daily rebalancing. The Sharpe ratio divides annualised arithmetic return above 6.5% by annualised volatility. Reported portfolio drawdowns follow the workbook, which starts at the first return. The builder includes starting capital as a possible peak.',
      ],
      [
        'Random portfolios',
        'A seeded Dirichlet search samples 10,000 weight vectors and minimises daily standard deviation minus daily mean. A further 1,500 draws produce a separate 20-point sampled frontier. HHI measures weight concentration.',
      ],
      [
        'ARDL logic: return to VECM',
        'Returns are daily log returns in percent; VaR and ES use the historical 5% tail of simple returns, and beta regresses each bank on the Nifty 50. AR(p), MA(q) and ARMA(p, q) models are fitted by maximum likelihood with a constant, choosing p and q by AIC (AR and MA up to 5, ARMA up to 2 each); Ljung–Box tests the residuals. The VAR uses daily log returns of the Nifty 50 and the four banks with the lag chosen by AIC (up to 10), with Granger tests, orthogonalised impulse responses (Nifty ordered first) and a 10-day variance decomposition. Johansen trace tests on log prices (constant in the cointegrating relation, lags by AIC) set the VECM rank; when no rank is supported, a rank-1 VECM is shown for illustration only.',
      ],
      [
        'ARDL',
        'The model explains log bank prices with their lags and current and lagged log macro inputs. AIC selects up to four lags. ADF tests examine unit roots. A case 3 bounds test uses an unrestricted constant and no trend. Interpret long-run terms only when the statistic clears the upper bound. The selected ARDL and companion UECM can have different lag orders.',
      ],
      [
        'Algorithmic trading',
        'Strategy A takes a long or short position based on the SMA pair. Strategy B waits for a crossover confirmed by MACD (12, 26, 9), RSI (14) and volume. It holds the last position until an opposite signal. A signal sets exposure for the following close-to-close return. Annual returns compound geometrically. The Sharpe ratio subtracts the effective daily equivalent of 6.5%.',
      ],
      [
        'How to read the results',
        'The project fits and evaluates models on historical data. Optimised weights use the full estimation window. A high in-sample fit cannot establish forecast accuracy, and these results do not establish causal effects.',
      ],
    ]
      .map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`)
      .join('') +
    '</div>'
  );
}
function methods() {
  pop('Research methods', methodContent());
}
const DEMO = [
  ['Overview', 'Compare bank performance', 'Switch between Growth and Drawdown. RBL rose the most over five years and also had the deepest drawdown.', () => go('overview')],
  ['Data library', 'Show the evidence', 'Open the source tables, download a results workbook or show the original notebook charts.', () => go('library')],
  ['ARDL logic', 'Start with return and risk', 'Compare each bank’s annual return, volatility, VaR and beta against the Nifty 50.', () => go('logic', 0, 0)],
  ['ARDL logic', 'Model one bank at a time', 'Open AR, ARMA and Moving average. Point out the small coefficients: daily bank returns are hard to forecast from their own past.', () => go('logic', 0, 2)],
  ['ARDL logic', 'Model the banks together', 'Open VAR for Granger causality and impulse responses, then VECM for the Johansen cointegration test.', () => go('logic', 0, 5)],
  ['ARDL logic', 'Explain the bounds test', 'Compare RBL’s statistic with the upper bound. Switch to 1Y to show why the interpretation changes.', () => go('logic', 1, 7)],
  ['Portfolio', 'Change the portfolio', 'Click Max Sharpe for 1Y. Switch to 5Y and click Max Sharpe again. Explain the shift from RBL alone to a mix of RBL and Axis.', () => { year = 1; go('portfolio', 1); }],
  ['Algorithmic trading', 'Test the HDFC strategy', 'Change the cost from 0 to 10 bps and run the backtest. Open the trade log, then reset.', () => { bank = 3; go('trading'); }],
  ['Investor analysis', 'Compare the windows', 'Explain why the best portfolio and the winning strategy change between the 1-year and 5-year horizons.', () => go('investor')],
];
function demoStep(i) {
  resetAll();
  DEMO[i][3]();
}
function guidePage() {
  return (
    note('Present the app in this order. Each step opens the right page with the right settings; use <b>Next</b> at the top right to move through the pages, or come back here at any time.') +
    `<div class="steps guide">` +
    DEMO.map(
      ([where, title, text], i) =>
        `<button class="step" onclick="demoStep(${i})"><span>${String(i + 1).padStart(2, '0')}</span><div><div class="where">${where}</div><h3>${title}</h3><p style="font-weight:500">${text}</p></div></button>`,
    ).join('') +
    '</div>'
  );
}
function guide() {
  go('guide');
}
