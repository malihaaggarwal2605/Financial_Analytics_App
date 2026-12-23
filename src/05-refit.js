// Conditional least squares with twice-reorthogonalised modified Gram–Schmidt.
// Preserve the four-row holdback so information criteria remain comparable.
const inner = (a, b) => sum(a.map((x, i) => x * b[i]));
function leastSquares(xs, y) {
  const p = xs.length,
    R = Array.from({ length: p }, () => Array(p).fill(0)),
    Q = [];
  for (let j = 0; j < p; j++) {
    const col = xs[j].slice();
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < j; i++) {
        const proj = inner(col, Q[i]);
        R[i][j] += proj;
        for (let k = 0; k < col.length; k++) col[k] -= proj * Q[i][k];
      }
    const norm = Math.sqrt(inner(col, col));
    if (norm < 1e-10) throw Error('Rank deficient lag matrix');
    R[j][j] = norm;
    Q.push(col.map((x) => x / norm));
  }
  const beta = Q.map((q) => inner(q, y));
  for (let i = p - 1; i >= 0; i--) {
    for (let j = i + 1; j < p; j++) beta[i] -= R[i][j] * beta[j];
    beta[i] /= R[i][i];
  }
  return beta;
}
function notebookOrder() {
  const terms = rows('Coefficients')
    .filter((r) => r[0] === ids[bank])
    .map((r) => r[1]);
  return [ids[bank], 'Nifty50', 'USDINR'].map((s) =>
    Math.max(-1, ...terms.filter((t) => t.startsWith(s + '.L')).map((t) => +t.split('.L')[1])),
  );
}
let override = null;
function fitModel(order) {
  const y = column(logData, bank + 1).slice(4),
    n = y.length,
    xs = [Array(n).fill(1)],
    names = ['Constant'];
  order.forEach((lag, i) => {
    for (let k = i === 0 ? 1 : 0; k <= lag; k++) {
      xs.push(column(logData, [bank + 1, 5, 6][i]).slice(4 - k, 4 - k + n));
      names.push([banks[bank], 'Nifty 50', 'USD/INR'][i] + ' · L' + k);
    }
  });
  const beta = leastSquares(xs, y),
    fitted = y.map((_, i) => sum(beta.map((b, j) => b * xs[j][i])));
  const errors = y.map((v, i) => v - fitted[i]),
    sigma2 = inner(errors, errors) / n;
  const neg2ll = n * (Math.log(2 * Math.PI * sigma2) + 1),
    k = beta.length + 1;
  return {
    order,
    beta,
    fitted,
    errors,
    names,
    n,
    rmse: Math.sqrt(sigma2),
    aic: neg2ll + 2 * k,
    bic: neg2ll + k * Math.log(n),
  };
}
function submitLags() {
  override = [0, 1, 2].map((i) => +$('#lag' + i).value);
  render(true);
}
function fitPanel() {
  const original = notebookOrder(),
    order = override || original,
    fitNow = fitModel(order),
    m = models[bank];
  const editors = ['Bank price', 'Nifty 50', 'USD/INR']
    .map(
      (v, i) =>
        `<label>${v}<br><select id="lag${i}" aria-label="${v} lag">${(i === 0 ? [1, 2, 3, 4] : [-1, 0, 1, 2, 3, 4]).map((k) => `<option value="${k}" ${k === order[i] ? 'selected' : ''}>${k === -1 ? 'Omit' : k === 0 ? 'Current only' : k + ' lag' + (k > 1 ? 's' : '')}</option>`).join('')}</select></label>`,
    )
    .join('');
  const changed = order.join() !== original.join(),
    diff = fitNow.aic - m[2];
  const labels = order.map((k) => (k === -1 ? 'omit' : k)).join(', ');
  return (
    `<div class="split">${picker()}${tag(changed ? 'Custom specification' : 'Project specification', changed ? 'warn' : '')}</div>` +
    card(
      'Refit ARDL · ' + banks[bank],
      'Change the lag orders and estimate the coefficients directly from the aligned daily observations.',
      `<div class="row" style="align-items:flex-end;margin-top:17px">${editors}${button('Fit model', 'submitLags()', 'action primary', 'model')}${button('Restore AIC choice', 'override=null;render(true)', 'action', 'reset')}</div>` +
        note(
          `Active order <b>(${labels})</b>. ${changed ? `AIC is ${fmt(Math.abs(diff), 3)} ${diff > 0 ? 'higher' : 'lower'} than the submitted model. Lower AIC favours the trade-off between likelihood and parameter count.` : 'The original lag specification is active. Change a lag and choose Fit model to compare.'} This experiment leaves the original bounds test, diagnostics and exported workbooks unchanged.`,
        ),
    ) +
    grid(
      metric('Re-estimated AIC', fmt(fitNow.aic, 3), 'Project ' + fmt(m[2], 3)) +
        metric('Re-estimated BIC', fmt(fitNow.bic, 3), 'Project ' + fmt(m[3], 3)) +
        metric('Log-price RMSE', fmt(fitNow.rmse, 6), 'Project ' + fmt(rows('Diagnostics')[bank][9], 6)) +
        metric('Fitted rows', fitNow.n, fitNow.beta.length + ' coefficients'),
      'four',
    ) +
    card(
      'Model errors',
      'Observed minus fitted log prices over identical estimation dates',
      line(
        column(logData, 0).slice(4),
        [
          ['Project', logData.slice(4).map((r, i) => r[bank + 1] - fit[i + 4][bank + 1])],
          ['Refit', fitNow.errors, { lineStyle: { type: 'dashed', width: 1.5 } }],
        ],
        '',
        { dec: 5, height: 260 },
      ),
    ) +
    tableCard(
      'Re-estimated coefficients · ' + banks[bank],
      ['Term', 'Estimate'],
      fitNow.names.map((v, i) => [v, fmt(fitNow.beta[i], 8)]),
      'Ordinary least squares with an intercept, contemporaneous macro inputs when included, and the same four-row holdback.',
    ) +
    note(
      'The model uses observed lagged prices. These are in-sample conditional fits. Compare information criteria within one bank and window only.',
    )
  );
}
