// Home page: welcome, headline results and the path through the app
function home() {
  const t5 = DB[5].t,
    best = t5.Portfolios[3],
    bt = t5['Bounds Test'].slice(1),
    algo = t5.Summary.slice(1),
    rr = DB[5].ts.rr.table;
  const lead = rr.slice(0, 4).reduce((a, b) => (b[2] > a[2] ? b : a));
  const coint = bt.filter((r) => r[2] > r[4]).map((r) => clean(r[0]).replace(' Bank', ''));
  const beats = algo.filter((r) => r[8] > 0).map((r) => clean(r[0]).replace(' Bank', ''));
  const weights = best
    .slice(4)
    .map((w, i) => [w, ticksShort[i]])
    .filter((x) => x[0] > 0.5)
    .map((x) => fmt(x[0], 0) + '% ' + x[1])
    .join(' + ');
  const flow = PAGES.slice(1).map((p, i) => [
    p,
    [
      'Prices, growth and drawdowns of the four banks at a glance.',
      'A guided walkthrough for presenting the app in class.',
      'Every source table, workbook and original chart.',
      'Return, risk, AR, ARMA, moving average, VAR, VECM and ARDL in one logical chain.',
      'Efficient frontier, optimal weights and a portfolio builder.',
      'Two moving-average strategies tested against buy-and-hold.',
      'What an investor concludes over 1 year versus 5 years.',
    ][i],
  ]);
  return (
    `<section class="card dark hero"><div class="heroText"><div class="eyebrow">Financial Analytics · Group 9</div><h1>BankLab</h1><p>An interactive study of four Indian bank stocks, <b>RBL Bank, IDFC First Bank, Axis Bank and HDFC Bank</b>, using daily NSE data over 1 year and 5 years.</p><div class="row" style="margin-top:22px">${button('Start with the overview', "go('overview')", 'action primary', 'next')}${button('Open the demo guide', "go('guide')", 'action ghost', 'play')}</div></div>` +
    `<div class="heroStats"><div><span>Best 5-year stock</span><b>${clean(lead[0])}</b><em>${pct(lead[2], 0)} total return</em></div><div><span>Best 5-year portfolio</span><b>${weights}</b><em>Sharpe ${fmt(best[3], 2)}</em></div><div><span>Long-run link with the Nifty</span><b>${coint.length ? coint.join(' and ') : 'None'}</b><em>ARDL bounds test, 5 years</em></div><div><span>Filtered strategy beats buy-and-hold</span><b>${beats.length ? beats.join(' and ') : 'None'}</b><em>5-year backtest</em></div></div></section>` +
    `<div class="split" style="margin-top:26px"><h2>How to use the app</h2><span class="sub">Follow the steps in order, or jump to any page from the menu</span></div>` +
    `<div class="flow">` +
    flow
      .map(
        ([p, d], i) =>
          `<button class="card flowCard" onclick="go('${p.key}')"><div class="split"><span class="badge">${i + 1}</span>${icon(p.icon, 20)}</div><h3>${p.label}</h3><p>${d}</p></button>`,
      )
      .join('') +
    '</div>' +
    `<section class="card team"><div><h3>Built by Group 9</h3><p>Aditi Jain · Maliha Aggarwal · Mansi Trivedi · Shubhi Dave</p></div><div><h3>Faculty mentor</h3><p>Dr. Neha Chhabra Roy</p></div><div><h3>Data</h3><p>Daily adjusted prices, Nifty 50 and USD/INR · NSE · INR · to 18 Dec 2026</p></div></section>`
  );
}
