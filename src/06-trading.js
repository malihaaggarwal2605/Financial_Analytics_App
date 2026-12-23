let fast = 12,
  slow = 26;
const strategies = ['Buy & hold', 'A · SMA long/short', 'B · Filtered long-only'];
function backtest(key, source = T, feeBp = fee, f = fast, l = slow) {
  const d = source[key].slice(1),
    cost = feeBp / 10000,
    c = column(d, 1),
    custom = f !== 12 || l !== 26;
  const quick = custom ? sma(c, f) : column(d, 3),
    long = custom ? sma(c, l) : column(d, 4);
  const signals = custom
    ? d.map((r, i) => {
        if (i < l || r[2] <= 0.7 * r[8]) return 0;
        if (quick[i] > long[i] && quick[i - 1] <= long[i - 1] && r[5] > r[6] && r[7] < 70) return 1;
        if (quick[i] < long[i] && quick[i - 1] >= long[i - 1] && r[5] < r[6] && r[7] > 30) return -1;
        return 0;
      })
    : column(d, 9);
  const pos = [],
    bl = [],
    trades = [],
    market = [],
    a = [],
    b = [];
  let held = 0,
    trade = null;
  for (let i = 0; i < d.length; i++) {
    const m = i ? c[i] / c[i - 1] - 1 : 0;
    market.push(m);
    const p = held,
      base = i && long[i - 1] != null ? (quick[i - 1] >= long[i - 1] ? 1 : -1) : 0;
    pos.push(p);
    bl.push(base);
    a.push(m * base - cost * Math.abs(base - (bl[i - 1] || 0)));
    b.push(m * p - cost * Math.abs(p - (pos[i - 1] || 0)));
    if (p && !trade) trade = { start: d[i][0], days: 0, net: 1 };
    if (p) {
      trade.days++;
      trade.net *= 1 + b[i];
      trade.end = d[i][0];
    }
    if (!p && trade) {
      trade.net *= 1 + b[i];
      trades.push({ ...trade, open: false });
      trade = null;
    }
    if (signals[i]) held = signals[i] > 0 ? 1 : 0;
  }
  if (trade) trades.push({ ...trade, open: true });
  const stats = [market, a, b].map((x) => {
    const m = mathStats(x);
    return {
      ...m,
      ann: (1 + m.total) ** (252 / x.length) - 1,
      sr: m.sd > 1e-14 ? ((m.mean - (1.065 ** (1 / 252) - 1)) * Math.sqrt(252)) / m.sd : null,
    };
  });
  return {
    d,
    c,
    quick,
    long,
    signals,
    stats,
    trades,
    bl,
    pos,
    a,
    b,
    market,
    time: avg(pos),
    wins: trades.length ? trades.filter((t) => t.net > 1).length / trades.length : null,
  };
}
function resetTrading() {
  fast = 12;
  slow = 26;
  fee = 0;
  render(true);
}
function setParams() {
  const f = +$('#fast').value,
    l = +$('#slow').value,
    bp = +$('#cost').value;
  if (
    ![f, l, bp].every(Number.isInteger) ||
    f < 2 ||
    l <= f ||
    l > 200 ||
    bp < 0 ||
    bp > 100 ||
    !$('#cost').value
  ) {
    $('#alert').textContent = 'Use integers with 2 ≤ fast < slow ≤ 200 and a fee of 0–100 basis points.';
    return;
  }
  fast = f;
  slow = l;
  fee = bp;
  render(true);
}
function tradeControls() {
  return (
    `<div class="card"><form onsubmit="event.preventDefault();setParams()"><div class="row" style="align-items:end"><label>Bank<br>${picker()}</label>` +
    [
      ['Fast SMA', 'fast', fast],
      ['Slow SMA', 'slow', slow],
      ['Cost (bps)', 'cost', fee],
    ]
      .map(
        ([label, id, v]) =>
          `<label>${label}<br><input id="${id}" type="number" min="${id === 'cost' ? 0 : 2}" max="${id === 'cost' ? 100 : 200}" value="${v}" required></label>`,
      )
      .join('') +
    `<button type="submit" class="action primary">Run backtest</button><button type="button" class="action" onclick="resetTrading()">Reset</button></div><div id="alert" class="down" role="alert"></div></form><div class="sub" style="margin-top:12px">Active run · SMA ${fast}/${slow} · ${fee} bps per side · ${fast === 12 && slow === 26 ? 'Saved signals include pre-window warm-up.' : 'Custom averages warm up inside this window. MACD, RSI and volume retain the project values.'} ${fee ? 'Buy and hold remains a frictionless benchmark.' : ''}</div></div>`
  );
}
function trading() {
  const runs = ids.map((k) => backtest(k)),
    x = runs[bank],
    s = x.stats,
    d = x.d,
    t = column(d, 0),
    diff = s[2].total - s[0].total;
  const summary =
    tabs(['Performance', 'Signals & filters', 'Trade log', 'All banks']) +
    tradeControls() +
    grid(
      metric('Buy & hold', delta(s[0].total), 'Total return') +
        metric('A · SMA long/short', delta(s[1].total), 'Total return') +
        metric('B · Filtered', delta(s[2].total), `${x.trades.length} holding periods`) +
        metric('B minus buy & hold', `${sign(diff)}${fmt(diff * 100)} pp`, 'Percentage points'),
      'four',
    );
  const sparse = x.trades.length < 5;
  let body = '';
  if (tab === 0) {
    body =
      card(
        'Growth of ₹1 · ' + banks[bank],
        'Daily compounded wealth · positions use the previous session’s signal',
        line(
          t,
          s.map((r, i) => [strategies[i], r.wealth]),
          '×',
          { dec: 4, colors: ['#64748b', '#b779e2', '#008c79'] },
        ),
      ) +
      note(
        `Strategy B was invested for <b>${pct(x.time, 1)}</b> of the window and ${diff > 0 ? 'beat' : diff < 0 ? 'trailed' : 'matched'} buy and hold by ${fmt(Math.abs(diff) * 100)} percentage points. ${s[0].total < 0 ? 'Sitting in cash can explain relative gains during a falling market.' : ''} ${sparse ? 'Fewer than five holding periods make this result particularly sensitive to individual trades.' : ''}`,
        sparse,
      ) +
      tableCard(
        'Strategy comparison',
        ['Strategy', 'Total return', 'Ann. return', 'Ann. volatility', 'Sharpe', 'Max drawdown'],
        s.map((v, i) => [
          strategies[i],
          delta(v.total),
          pct(v.ann),
          pct(v.vol),
          fmt(v.sr, 4),
          pct(v.mdd),
        ]),
        'Annualised returns use geometric compounding. Sharpe uses daily excess returns and a 6.5% effective annual risk-free rate.',
      ) +
      card(
        'Strategy drawdowns',
        'Loss relative to the highest previous wealth value',
        line(
          t,
          s.map((r, i) => [strategies[i], r.dd.map((v) => 100 * v)]),
          '%',
          { height: 255 },
        ),
      );
  } else if (tab === 1) {
    const marks = [1, -1].map((n, i) => [
      i ? 'Sell signal' : 'Buy signal',
      x.signals.map((v, j) => (v === n ? x.c[j] : null)),
      {
        type: 'scatter',
        symbol: 'triangle',
        symbolRotate: i ? 180 : 0,
        symbolSize: 12,
        showSymbol: true,
        z: 6,
        itemStyle: { color: i ? '#d53657' : '#049866' },
      },
    ]);
    const areas = [];
    for (let i = 0; i < t.length; i++) {
      if (x.bl[i] === -1) {
        let j = i;
        while (j < t.length - 1 && x.bl[j + 1] === -1) j++;
        areas.push([{ xAxis: t[i] }, { xAxis: t[Math.min(j + 1, t.length - 1)] }]);
        i = j;
      }
    }
    body =
      card(
        'Crossovers and signals · ' + banks[bank],
        'Triangles mark filtered signals. Pink bands show periods when Strategy A was short.',
        line(
          t,
          [
            [
              'Close',
              x.c,
              { markArea: { silent: true, itemStyle: { color: '#eb465214' }, data: areas } },
            ],
            ['SMA ' + fast, x.quick],
            ['SMA ' + slow, x.long],
            ...marks,
          ],
          '',
          { colors: ['#203852', '#3e68ee', '#f3982c', '#008c79', '#ce3656'], height: 345 },
        ),
      ) +
      grid(
        card(
          'MACD',
          '12 and 26 day EMAs · 9 day signal line',
          line(
            t,
            [
              ['MACD', column(d, 5)],
              ['Signal', column(d, 6)],
            ],
            '',
            { height: 225, dec: 3 },
          ),
        ) +
          card(
            'Relative strength index',
            'Wilder-style RSI · 14 sessions',
            line(
              t,
              [
                [
                  'RSI',
                  column(d, 7),
                  {
                    markLine: {
                      symbol: 'none',
                      data: [{ yAxis: 30 }, { yAxis: 70 }],
                      label: { position: 'insideEndTop' },
                    },
                  },
                ],
              ],
              '',
              { height: 225, min: 0, max: 100 },
            ),
          ),
      ) +
      card(
        'Volume filter',
        'Millions of shares · minimum of 70% of the 20-day average',
        line(
          t,
          [
            ['Volume', d.map((r) => r[2] / 1e6), { type: 'bar' }],
            ['Threshold', d.map((r) => (0.7 * r[8]) / 1e6)],
          ],
          'm',
          { height: 230 },
        ),
      ) +
      note(
        'Strategy A goes long when the fast average is at least the slow average and short otherwise. B buys on an upward crossover with MACD above its signal and RSI below 70. It exits on a downward crossover with MACD below its signal and RSI above 30. Both filtered signals require volume above the threshold.',
      );
  } else if (tab === 2) {
    const tradeRows = x.trades.map((r, i) => [
      i + 1,
      r.start,
      r.end,
      r.days,
      delta(r.net - 1),
      tag(r.open ? 'Open' : 'Closed', r.open ? 'neutral' : ''),
    ]);
    body =
      grid(
        metric('Buy signals', x.signals.filter((n) => n === 1).length) +
          metric('Sell signals', x.signals.filter((n) => n === -1).length) +
          metric('Win rate', pct(x.wins, 1), 'Includes open positions') +
          metric('Time invested', pct(x.time, 1)),
        'four',
      ) +
      tableCard(
        'Filtered trade log',
        ['#', 'First held', 'Last held', 'Sessions', 'Net return', 'Status'],
        tradeRows,
        'A repeated signal does not create a new trade. Closed returns include the exit charge. Open trades are marked to the final close.',
      ) +
      (!tradeRows.length ? note('No trades were triggered in this window.', true) : '') +
      card(
        'Position history',
        '+1 = long · 0 = cash · −1 = short',
        line(
          t,
          [
            ['Strategy A', x.bl, { step: 'end' }],
            ['Strategy B', x.pos, { step: 'end' }],
          ],
          '',
          { height: 218, dec: 0 },
        ),
      ) +
      tableCard(
        'Daily execution ledger',
        ['Date', 'Close ₹', 'Signal', 'A position', 'B position', 'A return', 'B return'],
        d.map((r, i) => [
          t[i],
          fmt(x.c[i]),
          x.signals[i] === 1 ? 'Buy' : x.signals[i] === -1 ? 'Sell' : '—',
          x.bl[i],
          x.pos[i],
          pct(x.a[i], 4),
          pct(x.b[i], 4),
        ]),
        'Signal dates precede position changes by one session.',
      );
  } else {
    body =
      card(
        'Total returns by bank',
        'Three strategies under the active settings',
        bars(
          ticksShort,
          strategies.map((v, i) => [v, runs.map((a) => 100 * a.stats[i].total)]),
        ),
      ) +
      tableCard(
        'Filtered strategy across banks',
        [
          'Bank',
          'Buy & hold',
          'Filtered',
          'Difference (pp)',
          'Trades',
          'Win rate',
          'Invested',
          'Max drawdown',
        ],
        runs.map((r, i) => [
          banks[i],
          delta(r.stats[0].total),
          delta(r.stats[2].total),
          fmt((r.stats[2].total - r.stats[0].total) * 100),
          r.trades.length,
          pct(r.wins),
          pct(r.time),
          pct(r.stats[2].mdd),
        ]),
      ) +
      tableCard(
        'All strategy measures',
        ['Bank', 'Strategy', 'Ann. return', 'Volatility', 'Sharpe', 'Max drawdown', 'Total'],
        runs.flatMap((r, i) =>
          r.stats.map((q, j) => [
            banks[i],
            strategies[j],
            pct(q.ann),
            pct(q.vol),
            fmt(q.sr, 4),
            pct(q.mdd),
            pct(q.total),
          ]),
        ),
      );
  }
  return (
    summary +
    body +
    note(
      'One basis point is 0.01%. A reversal from long to short incurs two sides of cost. Both rules assume zero cash yield and exclude taxes, stock borrowing fees and slippage.',
    )
  );
}
