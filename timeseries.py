"""Time-series models for the ARDL logic page: return, risk, AR, MA, ARMA, VAR and VECM.

All models use the same saved data as the rest of BankLab (data/1Y and data/5Y), so the
results are fixed and reproducible. Returns are daily log returns in percent.
"""

import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from statsmodels.stats.diagnostic import acorr_ljungbox
from statsmodels.tsa.api import VAR
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.stattools import acf, pacf, adfuller
from statsmodels.tsa.vector_ar.vecm import VECM, coint_johansen, select_order

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parent
BANKS = ["RBL_Bank", "IDFC_First_Bank", "Axis_Bank", "HDFC_Bank"]
TD = 252
H = 10  # forecast and impulse-response horizon (trading days)


def r(x, d=6):
    if x is None:
        return None
    x = float(x)
    return None if not np.isfinite(x) else round(x, d)


def load(y):
    d = pd.read_csv(ROOT / "data" / f"{y}Y" / "ardl_data.csv", parse_dates=["Date"]).set_index("Date")
    return d[BANKS + ["Nifty50"]].dropna()


def fit_arima(x, p, q):
    return ARIMA(x, order=(p, 0, q), trend="c").fit()


def model_block(x, p, q, dates):
    m = fit_arima(x, p, q)
    names = list(m.model.param_names)
    P, SE, PV = (np.asarray(v) for v in (m.params, m.bse, m.pvalues))
    keep = [i for i, n in enumerate(names) if n != "sigma2"]
    lb = acorr_ljungbox(m.resid, lags=[10], return_df=True)
    fc = m.get_forecast(H)
    ci = fc.conf_int(alpha=0.05)
    tail = 60
    return dict(
        order=[p, q],
        aic=r(m.aic, 3),
        bic=r(m.bic, 3),
        params=[[names[i], r(P[i]), r(SE[i]), r(PV[i], 6)] for i in keep],
        sigma=r(np.sqrt(P[names.index("sigma2")]), 5),
        lb_p=r(lb["lb_pvalue"].iloc[0], 6),
        forecast=[[r(v, 5), r(lo, 5), r(hi, 5)] for v, (lo, hi) in zip(np.asarray(fc.predicted_mean), np.asarray(ci))],
        actual=[r(v, 5) for v in x[-tail:]],
        fitted=[r(v, 5) for v in (x - m.resid)[-tail:]],
        dates=[d.strftime("%Y-%m-%d") for d in dates[-tail:]],
    )


def univariate(ret):
    out = {}
    for b in BANKS:
        x = ret[b].values
        dates = ret.index
        grid = {}
        for p in range(0, 3):
            for q in range(0, 3):
                try:
                    grid[(p, q)] = fit_arima(x, p, q).aic
                except Exception:
                    grid[(p, q)] = np.nan
        ar_aic = {p: fit_arima(x, p, 0).aic for p in range(1, 6)}
        ma_aic = {q: fit_arima(x, 0, q).aic for q in range(1, 6)}
        p_ar = min(ar_aic, key=ar_aic.get)
        q_ma = min(ma_aic, key=ma_aic.get)
        arma = {k: v for k, v in grid.items() if k[0] > 0 and k[1] > 0}
        p_b, q_b = min(arma, key=arma.get)
        ci = 1.96 / np.sqrt(len(x))
        out[b] = dict(
            acf=[r(v, 5) for v in acf(x, nlags=20)[1:]],
            pacf=[r(v, 5) for v in pacf(x, nlags=20)[1:]],
            band=r(ci, 5),
            adf=[r(adfuller(x, autolag="AIC")[0], 4), r(adfuller(x, autolag="AIC")[1], 6)],
            ar_aic=[[p, r(v, 3)] for p, v in ar_aic.items()],
            ma_aic=[[q, r(v, 3)] for q, v in ma_aic.items()],
            arma_grid=[[p, q, r(grid[(p, q)], 3)] for p in range(3) for q in range(3)],
            ar=model_block(x, p_ar, 0, dates),
            ma=model_block(x, 0, q_ma, dates),
            arma=model_block(x, p_b, q_b, dates),
        )
    return out


def returns_risk(px, ret, nifty_px):
    simple = px.pct_change().dropna()
    nifty_ret = nifty_px.pct_change().dropna()
    simple = simple.join(nifty_ret.rename("Nifty50"), how="left")
    levels = px.join(nifty_px.rename("Nifty50"), how="left")
    table, risk = [], []
    for b in BANKS + ["Nifty50"]:
        s = simple[b].dropna()
        lv = levels[b].dropna()
        cum = lv.iloc[-1] / lv.iloc[0] - 1
        mu, sd = s.mean() * TD, s.std() * np.sqrt(TD)
        down = s[s < 0].std() * np.sqrt(TD)
        var = -np.percentile(s, 5)
        es = -s[s <= np.percentile(s, 5)].mean()
        eq = (1 + s).cumprod()
        mdd = (eq / eq.cummax() - 1).min()
        if b == "Nifty50":
            beta, corr = 1.0, 1.0
        else:
            j = pd.concat([s, nifty_ret], axis=1, join="inner").values
            beta = np.cov(j[:, 0], j[:, 1])[0, 1] / np.var(j[:, 1], ddof=1)
            corr = np.corrcoef(j[:, 0], j[:, 1])[0, 1]
        table.append([b, r(mu), r(cum), r(s.mean()), r(s.max()), r(s.min()), r((s > 0).mean()), r(s.skew(), 4), r(s.kurt(), 4)])
        risk.append([b, r(sd), r(down), r(var), r(es), r(mdd), r(beta, 4), r(corr, 4)])
    roll = (simple.rolling(30, min_periods=25).std() * np.sqrt(TD) * 100).dropna()
    monthly = (1 + simple).resample("ME").prod() - 1
    hist = {}
    for b in BANKS + ["Nifty50"]:
        v = ret[b].values
        edges = np.linspace(-6, 6, 49)
        h, _ = np.histogram(np.clip(v, -5.99, 5.99), bins=edges)
        hist[b] = [int(c) for c in h]
    return dict(
        table=table,
        risk=risk,
        roll_dates=[d.strftime("%Y-%m-%d") for d in roll.index],
        roll={b: [r(v, 3) for v in roll[b]] for b in BANKS + ["Nifty50"]},
        months=[d.strftime("%b %Y") for d in monthly.index],
        monthly={b: [r(v * 100, 3) for v in monthly[b]] for b in BANKS + ["Nifty50"]},
        hist_edges=[r(e, 2) for e in np.linspace(-6, 6, 49)],
        hist=hist,
    )


def var_block(ret):
    cols = ["Nifty50"] + BANKS
    data = ret[cols]
    sel = VAR(data).select_order(10)
    p = max(1, int(sel.selected_orders["aic"]))
    res = VAR(data).fit(p)
    gr = []
    for b in BANKS:
        t1 = res.test_causality(b, ["Nifty50"], kind="f")
        t2 = res.test_causality("Nifty50", [b], kind="f")
        gr.append([b, r(t1.test_statistic, 4), r(t1.pvalue, 6), r(t2.test_statistic, 4), r(t2.pvalue, 6)])
    irf = res.irf(H)
    oi = irf.orth_irfs  # (H+1, k, k): response of i to shock j
    fevd = res.fevd(H).decomp  # (k, H, k)
    k = len(cols)
    lag1 = res.coefs[0]
    return dict(
        cols=cols,
        lag=p,
        sel=[[name, int(v)] for name, v in sel.selected_orders.items()],
        aic=r(res.aic, 4),
        nobs=int(res.nobs),
        stable=bool(res.is_stable()),
        granger=gr,
        irf={cols[i]: [r(oi[h, i, 0], 5) for h in range(H + 1)] for i in range(k)},
        irf_self={cols[i]: [r(oi[h, i, i], 5) for h in range(H + 1)] for i in range(k)},
        fevd=[[cols[i]] + [r(fevd[i, H - 1, j] * 100, 3) for j in range(k)] for i in range(k)],
        lag1=[[cols[i]] + [r(lag1[i, j], 5) for j in range(k)] for i in range(k)],
        corr=[[cols[i]] + [r(v, 4) for v in np.corrcoef(res.resid.T)[i]] for i in range(k)],
    )


def vecm_block(logp):
    cols = ["Nifty50"] + BANKS
    data = logp[cols]
    lags = select_order(data, maxlags=8, deterministic="ci")
    kd = max(1, int(lags.aic))
    jo = coint_johansen(data, det_order=0, k_ar_diff=kd)
    trace = [[f"r ≤ {i}", r(jo.lr1[i], 4), r(jo.cvt[i, 1], 4), bool(jo.lr1[i] > jo.cvt[i, 1])] for i in range(len(cols))]
    maxeig = [[f"r = {i}", r(jo.lr2[i], 4), r(jo.cvm[i, 1], 4), bool(jo.lr2[i] > jo.cvm[i, 1])] for i in range(len(cols))]
    rank = 0
    while rank < len(cols) and jo.lr1[rank] > jo.cvt[rank, 1]:
        rank += 1
    rank10 = 0
    while rank10 < len(cols) and jo.lr1[rank10] > jo.cvt[rank10, 0]:
        rank10 += 1
    used = max(rank, 1)
    m = VECM(data, k_ar_diff=kd, coint_rank=used, deterministic="ci").fit()
    system = dict(
            used=used,
            alpha=[[cols[i]] + [r(m.alpha[i, j], 6) for j in range(used)] + [r(m.pvalues_alpha[i, 0], 6)] for i in range(len(cols))],
            beta=[[cols[i]] + [r(m.beta[i, j] / m.beta[0, j], 5) for j in range(used)] for i in range(len(cols))],
    )
    pairs = []
    for b in BANKS:
        d2 = logp[[b, "Nifty50"]]
        k2 = max(1, int(select_order(d2, maxlags=8, deterministic="ci").aic))
        j2 = coint_johansen(d2, det_order=0, k_ar_diff=k2)
        rk = int(j2.lr1[0] > j2.cvt[0, 1])
        m2 = VECM(d2, k_ar_diff=k2, coint_rank=1, deterministic="ci").fit()
        a = m2.alpha[0, 0]
        hl = np.log(0.5) / np.log(1 + a) if -1 < a < 0 else None
        pairs.append([
            b, k2, r(j2.lr1[0], 4), r(j2.cvt[0, 1], 4), rk,
            r(-m2.beta[1, 0] / m2.beta[0, 0], 4), r(a, 6), r(m2.pvalues_alpha[0, 0], 6),
            r(m2.alpha[1, 0], 6), r(hl, 1),
        ])
    return dict(cols=cols, lag=kd, trace=trace, maxeig=maxeig, rank=rank, rank10=rank10, system=system, pairs=pairs)


def compute(y):
    d = load(y)
    px = pd.read_csv(ROOT / "data" / f"{y}Y" / "prices.csv", parse_dates=["Date"]).set_index("Date")
    logp = np.log(d)
    ret = (logp.diff().dropna()) * 100
    return dict(
        start=d.index[0].strftime("%Y-%m-%d"),
        end=d.index[-1].strftime("%Y-%m-%d"),
        n=int(len(ret)),
        rr=returns_risk(px, ret, d["Nifty50"]),
        uni=univariate(ret),
        var=var_block(ret),
        vecm=vecm_block(logp),
    )


if __name__ == "__main__":
    import json, time
    for y in (1, 5):
        t = time.time()
        out = compute(y)
        print(y, "Y", round(time.time() - t, 1), "s", len(json.dumps(out)) // 1000, "KB")
        print(" VAR lag", out["var"]["lag"], "VECM lag", out["vecm"]["lag"], "rank", out["vecm"]["rank"])
        for b in BANKS:
            u = out["uni"][b]
            print(" ", b, "AR", u["ar"]["order"], "MA", u["ma"]["order"], "ARMA", u["arma"]["order"], "LB", u["arma"]["lb_p"])
        for p in out["vecm"]["pairs"]:
            print("  pair", p)
        for g in out["var"]["granger"]:
            print("  granger", g)
